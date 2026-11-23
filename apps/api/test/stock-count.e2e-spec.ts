import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DailyCountController, stockDay } from '../src/features/stock/daily-count.controller.js';
import { OperationsController } from '../src/features/operations/operations.controller.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';
import { Prisma } from '../src/generated/prisma/client.js';

describe.skipIf(process.env.RMS_STOCK_DB_TEST !== '1')('Estoque — API e PostgreSQL', () => {
  it('persiste contagens, impede duplicação, valida acesso e reverte fixtures', async () => {
    await ConfigModule.forRoot({ envFilePath: ['.env', '../../.env'] });
    const db = new PrismaService(new ConfigService());
    const employeeId = randomUUID(), itemId = randomUUID();
    const rollback = new Error('rollback intencional');
    let app: INestApplication<App> | undefined;
    let roles = ['STOCK'];
    try {
      await expect(db.$transaction(async (tx) => {
        await tx.employee.create({ data: { id: employeeId, username: employeeId, name: 'Operador teste', passwordHash: 'test', roles: ['STOCK'] } });
        await tx.stockItem.create({ data: { id: itemId, name: itemId, unit: 'un', quantity: 20, minimum: 5 } });
        const transactional = new Proxy(tx, { get(target, key) { if (key === 'onModuleDestroy') return undefined; return key === '$transaction' ? (callback: (value: typeof tx) => unknown) => callback(tx) : Reflect.get(target, key); } }) as unknown as PrismaService;
        const module = await Test.createTestingModule({ controllers: [DailyCountController, OperationsController], providers: [AccessGuard, { provide: PrismaService, useValue: transactional }, { provide: IdentityService, useValue: { employee: async () => ({ id: employeeId, roles }) } }] }).compile();
        app = module.createNestApplication();
        app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
        app.useGlobalGuards(module.get(AccessGuard));
        await app.init();
        const server = app.getHttpServer();
        const payload = { requestId: randomUUID(), day: stockDay(), quantity: 17, expectedQuantity: 20, notes: 'Contagem teste' };
        await request(server).post(`/operations/stock/${itemId}/counts`).send({ ...payload, quantity: -1 }).expect(400);
        await request(server).post(`/operations/stock/${itemId}/counts`).send({ ...payload, expectedQuantity: 19 }).expect(409);
        await request(server).post(`/operations/stock/${itemId}/counts`).send(payload).expect(201);
        await request(server).post(`/operations/stock/${itemId}/counts`).send(payload).expect(201);
        expect((await tx.stockItem.findUniqueOrThrow({ where: { id: itemId } })).quantity).toBe(17);
        expect(await tx.stockDailyCount.count({ where: { itemId } })).toBe(1);
        expect(await tx.stockMovement.count({ where: { itemId } })).toBe(1);
        await request(server).post(`/operations/stock/${itemId}/counts`).send({ ...payload, requestId: randomUUID(), expectedQuantity: 17 }).expect(409);
        const movement = { requestId: randomUUID(), delta: 3, reason: 'Recebimento teste' };
        await request(server).post(`/operations/stock/${itemId}/movements`).send(movement).expect(204);
        await request(server).post(`/operations/stock/${itemId}/movements`).send(movement).expect(204);
        expect((await tx.stockItem.findUniqueOrThrow({ where: { id: itemId } })).quantity).toBe(20);
        const list = await request(server).get('/operations/stock').expect(200);
        expect(list.body.find((item: { id: string }) => item.id === itemId).counts[0]).toMatchObject({ previousQuantity: 20, countedQuantity: 17, difference: -3, employee: { name: 'Operador teste' } });
        roles = ['CASHIER'];
        await request(server).get('/operations/stock').expect(403);
        roles = ['MANAGER'];
        await request(server).get('/operations/stock').expect(200);
        throw rollback;
      }, { timeout: 30000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable })).rejects.toBe(rollback);
      expect(await db.stockItem.findUnique({ where: { id: itemId } })).toBeNull();
      expect(await db.employee.findUnique({ where: { id: employeeId } })).toBeNull();
    } finally { try { await app?.close(); } finally { await db.$disconnect(); } }
  }, 40000);
});
