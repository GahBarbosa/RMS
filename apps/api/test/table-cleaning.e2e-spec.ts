import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityController } from '../src/features/identity/identity.controller.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';
import { CatalogController } from '../src/features/service-sessions/catalog.controller.js';
import { ServiceSessionsController } from '../src/features/service-sessions/service-sessions.controller.js';
import { ServiceSessionsService } from '../src/features/service-sessions/service-sessions.service.js';
import { CheckoutController } from '../src/features/checkout/checkout.controller.js';
import { OperationsController } from '../src/features/operations/operations.controller.js';
import { demoEmployees } from '../src/features/demo/demo-config.js';
describe('Mesas e limpeza — API/SQLite real', () => {
  it('transfere, atualiza KDS, aguarda limpeza, libera por prazo ou garçom e protege atendimento ativo', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rms-tables-test-'));
    const mod = await Test.createTestingModule({ controllers: [IdentityController, CatalogController, ServiceSessionsController, CheckoutController, OperationsController], providers: [PrismaService, IdentityService, AccessGuard, ServiceSessionsService, { provide: ConfigService, useValue: new ConfigService({ RMS_DEMO_MODE: 'true', RMS_DEMO_DB_PATH: join(dir, 'test.db') }) }] }).compile();
    const app = mod.createNestApplication(); app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })); app.useGlobalGuards(mod.get(AccessGuard));
    try {
      await app.init(); const server = app.getHttpServer(), db = mod.get(PrismaService);
      const waiter = await mod.get(IdentityService).demoLogin(demoEmployees[3].id), manager = await mod.get(IdentityService).demoLogin(demoEmployees[0].id), cashier = await mod.get(IdentityService).demoLogin(demoEmployees[1].id);
      const cookie = 'rms_session=' + waiter.token, admin = 'rms_session=' + manager.token, cash = 'rms_session=' + cashier.token;
      const session = await db.serviceSession.findFirstOrThrow();
      const target = await db.restaurantTable.findFirstOrThrow({ where: { id: { not: session.tableId } } });
      await request(server).patch(`/tables/${target.id}/status`).set('Cookie', cash).send({ status: 'OCCUPIED' }).expect(403);
      const before = Date.now();
      await request(server).patch(`/tables/${session.tableId}/attendance`).set('Cookie', cookie).send({ sessionId: session.id, targetId: target.id }).expect(200);
      const source = await db.restaurantTable.findUniqueOrThrow({ where: { id: session.tableId } });
      expect(source.occupancy).toBe('CLEANING'); expect(source.availableAt!.getTime()).toBeGreaterThanOrEqual(before + 120000);
      for (const station of ['kitchen', 'bar']) expect((await request(server).get(`/operations/${station}`).set('Cookie', admin).expect(200)).body[0].table).toBe(target.name);
      await request(server).patch(`/tables/${target.id}/status`).set('Cookie', cookie).send({ status: 'FREE' }).expect(409);
      const order = { requestId: randomUUID(), tableId: source.id, tabs: [{ number: '103', items: [{ productId: 'soda-01', quantity: 1, requestedBy: '103', participants: ['103'], ingredients: [], modifiers: [] }] }] };
      await request(server).post('/service-sessions').set('Cookie', cookie).send(order).expect(409);
      await db.restaurantTable.update({ where: { id: source.id }, data: { availableAt: new Date(Date.now() - 1) } });
      expect((await request(server).get('/tables').set('Cookie', cookie).expect(200)).body.find((t: { id: string }) => t.id === source.id).status).toBe('FREE');
      await request(server).patch(`/tables/${source.id}/status`).set('Cookie', cookie).send({ status: 'OCCUPIED' }).expect(200);
      expect((await request(server).get('/tables').set('Cookie', cookie).expect(200)).body.find((t: { id: string }) => t.id === source.id).status).toBe('OCCUPIED');
      await request(server).patch(`/tables/${source.id}/status`).set('Cookie', cookie).send({ status: 'FREE' }).expect(200);
      for (const [number, price] of [['101', 3500], ['102', 3600]] as const) {
        const tab = await db.registeredTab.findUniqueOrThrow({ where: { number } });
        const payload = { requestId: randomUUID(), method: 'PIX', amountInCents: price, expectedBalanceInCents: price, openedAt: tab.openedAt.toISOString() };
        await request(server).post(`/checkout/${number}`).set('Cookie', cash).send(payload).expect(201);
        const state = await db.restaurantTable.findUniqueOrThrow({ where: { id: target.id } });
        expect(state.occupancy).toBe(number === '101' ? 'OCCUPIED' : 'CLEANING');
        if (number === '102') {
          expect(state.availableAt!.getTime() - Date.now()).toBeGreaterThan(290000);
          await request(server).post(`/checkout/${number}`).set('Cookie', cash).send(payload).expect(201);
          expect((await db.restaurantTable.findUniqueOrThrow({ where: { id: target.id } })).availableAt).toEqual(state.availableAt);
        }
      }
      await db.restaurantTable.update({ where: { id: target.id }, data: { availableAt: new Date(Date.now() - 1) } });
      expect((await request(server).get('/tables').set('Cookie', cookie).expect(200)).body.find((t: { id: string }) => t.id === target.id).status).toBe('FREE');
      await db.restaurantTable.update({ where: { id: target.id }, data: { occupancy: 'CLEANING', availableAt: new Date(Date.now() + 300000) } });
      await request(server).patch(`/tables/${target.id}/status`).set('Cookie', cookie).send({ status: 'FREE' }).expect(200);
      expect((await db.restaurantTable.findUniqueOrThrow({ where: { id: target.id } })).availableAt).toBeNull();
    } finally { try { await app.close(); } finally { rmSync(dir, { recursive: true, force: true }); } }
  }, 45000);
});
