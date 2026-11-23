import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CheckoutController } from '../src/features/checkout/checkout.controller.js';
import { OperationsController } from '../src/features/operations/operations.controller.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';
import { Prisma } from '../src/generated/prisma/client.js';

describe.skipIf(process.env.RMS_PRODUCTION_DB_TEST !== '1')('Lotes de produção — API e PostgreSQL', () => {
  it('inicia, conclui e reabre parte do lote sem alterar outros pedidos ou estações', async () => {
    await ConfigModule.forRoot({ envFilePath: ['.env', '../../.env'] });
    const db = new PrismaService(new ConfigService());
    const suffix = randomUUID();
    const rollback = new Error('rollback intencional dos fixtures');
    let app: INestApplication<App> | undefined;
    let roles = ['KITCHEN'];
    let failSecondUpdate = false;
    try {
      await expect(db.$transaction(async (tx) => {
        await tx.employee.create({ data: { id: suffix, username: suffix, name: 'Garçom teste', passwordHash: 'test', roles: ['WAITER'] } });
        let tabNumber = String(Math.floor(100000 + Math.random() * 899999));
        while (await tx.registeredTab.findUnique({ where: { number: tabNumber } })) tabNumber = String(Math.floor(100000 + Math.random() * 899999));
        await tx.registeredTab.create({ data: { number: tabNumber, customerName: 'Cliente teste', customerPhone: '11999999999' } });
        const table = await tx.restaurantTable.create({ data: { id: suffix, name: 'Mesa teste produção', sector: 'Teste' } });
        const category = await tx.category.create({ data: { id: suffix, name: 'Teste produção' } });
        const product = await tx.product.create({ data: { id: suffix, name: 'Produto teste', image: '/test-product.jpg', categoryId: category.id, priceInCents: 1000 } });
        const session = await tx.serviceSession.create({ data: { requestId: randomUUID(), requestHash: 'test', tableId: table.id, tableName: table.name } });
        const tab = await tx.tab.create({ data: { number: tabNumber, sessionId: session.id } });
        const order = await tx.order.create({ data: { sessionId: session.id, requestId: randomUUID(), requestHash: 'test' } });
        const nextOrder = await tx.order.create({ data: { sessionId: session.id, requestId: randomUUID(), requestHash: 'test' } });
        const makeItem = (orderId: string, station: 'KITCHEN' | 'BAR') => tx.orderItem.create({ data: { orderId, station, requestedById: tab.id, productId: product.id, productName: product.name, quantity: 3, unitPriceInCents: 1000, participants: { create: { tabId: tab.id, amountInCents: 3000 } } } });
        const first = await makeItem(order.id, 'KITCHEN'), second = await makeItem(order.id, 'KITCHEN');
        const bar = await makeItem(order.id, 'BAR'), later = await makeItem(nextOrder.id, 'KITCHEN');
        const transactional = new Proxy(tx, { get(target, key) { if (key === 'onModuleDestroy') return undefined; return key === '$transaction' ? async (callback: (value: typeof tx) => unknown) => {
          await tx.$executeRawUnsafe('SAVEPOINT production_batch_test');
          try {
            let writes = 0;
            const client = new Proxy(tx, { get(target, key) {
              if (key !== 'orderItem') return Reflect.get(target, key);
              return new Proxy(target.orderItem, { get(delegate, method) {
                if (method !== 'updateMany') return Reflect.get(delegate, method);
                return async (args: Prisma.OrderItemUpdateManyArgs) => {
                  if (failSecondUpdate && ++writes === 2) return { count: 0 };
                  return delegate.updateMany(args);
                };
              } });
            } });
            const result = await callback(client);
            await tx.$executeRawUnsafe('RELEASE SAVEPOINT production_batch_test'); return result;
          }
          catch (error) { await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT production_batch_test'); await tx.$executeRawUnsafe('RELEASE SAVEPOINT production_batch_test'); throw error; }
        } : Reflect.get(target, key); } }) as unknown as PrismaService;
        const module = await Test.createTestingModule({ controllers: [OperationsController, CheckoutController], providers: [AccessGuard, { provide: PrismaService, useValue: transactional }, { provide: IdentityService, useValue: { employee: async () => ({ id: suffix, roles }) } }] }).compile();
        app = module.createNestApplication();
        app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
        app.useGlobalGuards(module.get(AccessGuard));
        await app.init();
        const server = app.getHttpServer();
        const route = `/operations/kitchen/orders/${order.id}`;
        const pending = [first, second].map(({ id }) => ({ id, expectedStatus: 'PENDING', status: 'PREPARING' }));
        await request(server).patch(route).send({ items: [pending[0]] }).expect(409);
        failSecondUpdate = true;
        await request(server).patch(route).send({ items: pending }).expect(409);
        expect((await tx.orderItem.findUniqueOrThrow({ where: { id: first.id } })).productionStatus).toBe('PENDING');
        failSecondUpdate = false;
        await request(server).patch(route).send({ items: pending }).expect(204);
        await request(server).patch(route).send({ items: pending }).expect(409);
        const complete = pending.map((item) => ({ ...item, expectedStatus: 'PREPARING', status: 'READY' }));
        await request(server).patch(route).send({ items: complete }).expect(204);
        const partial = complete.map((item, index) => ({ ...item, expectedStatus: 'READY', status: index === 0 ? 'READY' : 'PREPARING' }));
        await request(server).patch(route).send({ items: partial }).expect(204);
        const firstSaved = await tx.orderItem.findUniqueOrThrow({ where: { id: first.id } });
        const secondSaved = await tx.orderItem.findUniqueOrThrow({ where: { id: second.id } });
        expect(firstSaved.productionStatus).toBe('READY');
        expect(firstSaved.completedAt).not.toBeNull();
        expect(firstSaved.quantity).toBe(3);
        expect(secondSaved.productionStatus).toBe('PREPARING');
        expect(secondSaved.completedAt).toBeNull();
        for (const item of [bar, later]) expect((await tx.orderItem.findUniqueOrThrow({ where: { id: item.id } })).productionStatus).toBe('PENDING');
        const listed = await request(server).get('/operations/kitchen').expect(200);
        expect(listed.body.find((item: { id: string }) => item.id === first.id)).toMatchObject({ image: '/test-product.jpg', completedAt: firstSaved.completedAt!.toISOString(), canceledAt: null });
        const canceledAt = new Date();
        await tx.orderItem.update({ where: { id: second.id }, data: { canceledAt, cancellationReason: 'Cliente desistiu' } });
        const canceledList = await request(server).get('/operations/kitchen').expect(200);
        expect(canceledList.body.find((item: { id: string }) => item.id === second.id)).toMatchObject({ canceledAt: canceledAt.toISOString(), cancellationReason: 'Cliente desistiu' });
        await request(server).patch(route).send({ items: partial }).expect(409);
        await request(server).patch(route).send({ items: [{ id: first.id, expectedStatus: 'READY', status: 'PREPARING' }] }).expect(204);
        expect((await tx.orderItem.findUniqueOrThrow({ where: { id: second.id } })).canceledAt).not.toBeNull();
        await tx.orderItem.update({ where: { id: second.id }, data: { canceledAt: new Date(Date.now() - 7200000) } });
        expect((await request(server).get('/operations/kitchen').expect(200)).body.some((item: { id: string }) => item.id === second.id)).toBe(false);
        roles = ['BAR'];
        await request(server).patch(route).send({ items: partial }).expect(403);
        await request(server).patch(`/operations/bar/orders/${order.id}`).send({ items: [{ id: bar.id, expectedStatus: 'PENDING', status: 'PREPARING' }] }).expect(204);
        roles = ['WAITER'];
        const waiterList = await request(server).get('/operations/waiter').expect(200);
        expect(waiterList.body.every((item: { status: string; canceledAt: string | null }) => ['PENDING', 'PREPARING'].includes(item.status) && !item.canceledAt)).toBe(true);
        expect(waiterList.body.some((item: { id: string }) => item.id === later.id)).toBe(true);
        await request(server).post(`/checkout/${tabNumber}/items/${bar.id}/cancel`).send({ reason: 'Cliente desistiu' }).expect(409);
        // Finish an item and confirm the waiter cannot bypass the rule through the checkout API.
        roles = ['KITCHEN'];
        await request(server).patch(route).send({ items: [{ id: first.id, expectedStatus: 'PREPARING', status: 'READY' }] }).expect(204);
        roles = ['WAITER'];
        expect((await request(server).get('/operations/waiter').expect(200)).body.some((item: { id: string }) => item.id === first.id)).toBe(false);
        await request(server).post(`/checkout/${tabNumber}/items/${first.id}/cancel`).send({ reason: 'Cliente desistiu' }).expect(409);
        await request(server).post(`/checkout/${tabNumber}/items/${later.id}/cancel`).send({ reason: 'x' }).expect(400);
        await request(server).post(`/checkout/${tabNumber}/items/${later.id}/cancel`).send({ reason: 'Cliente desistiu' }).expect(201);
        expect((await tx.orderItem.findUniqueOrThrow({ where: { id: later.id } }))).toMatchObject({ canceledById: suffix, cancellationReason: 'Cliente desistiu' });
        expect((await request(server).get('/operations/waiter').expect(200)).body.some((item: { id: string }) => item.id === later.id)).toBe(false);
        throw rollback;
      }, { timeout: 30000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable })).rejects.toBe(rollback);
      expect(await db.restaurantTable.findUnique({ where: { id: suffix } })).toBeNull();
    } finally { try { await app?.close(); } finally { await db.$disconnect(); } }
  }, 40000);
});
