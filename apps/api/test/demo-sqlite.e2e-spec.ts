import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { IdentityController } from '../src/features/identity/identity.controller.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';
import { CatalogController } from '../src/features/service-sessions/catalog.controller.js';
import { CashDrawerController } from '../src/features/cash-shifts/cash-drawer.controller.js';
import { CashDrawerService } from '../src/features/cash-shifts/cash-drawer.service.js';
import { CashShiftService } from '../src/features/cash-shifts/cash-shift.service.js';
import { ServiceSessionsController } from '../src/features/service-sessions/service-sessions.controller.js';
import { ServiceSessionsService } from '../src/features/service-sessions/service-sessions.service.js';
import { OperationsController } from '../src/features/operations/operations.controller.js';
import { CheckoutController } from '../src/features/checkout/checkout.controller.js';
import { CustomersController } from '../src/features/customers/customers.controller.js';
import { ScheduleController } from '../src/features/reception/schedule.controller.js';
import { ScheduleService } from '../src/features/reception/schedule.service.js';
import { demoEmployees } from '../src/features/demo/demo-config.js';
describe('Demonstração SQLite real', () => {
  it('inicializa dados, autentica perfis e restaura sessão em outra instância', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rms-demo-test-'));
    const config = new ConfigService({ RMS_DEMO_MODE: 'true', RMS_DEMO_DB_PATH: join(dir, 'demo.db'), DATABASE_URL: 'postgresql://invalid:invalid@127.0.0.1:1/do-not-use' });
    const module = await Test.createTestingModule({ controllers: [ServiceSessionsController, OperationsController, CheckoutController, CustomersController, ScheduleController, IdentityController, CatalogController, CashDrawerController], providers: [ServiceSessionsService, ScheduleService, IdentityService, AccessGuard, PrismaService, CashDrawerService, CashShiftService, { provide: ConfigService, useValue: config }] }).compile();
    const app = module.createNestApplication(); app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })); app.useGlobalGuards(module.get(AccessGuard));
    try {
      await app.init(); const server = app.getHttpServer(); const db = module.get(PrismaService);
      expect(db.demoMode).toBe(true);
      expect((await request(server).get('/identity/demo').expect(200)).body.employees).toHaveLength(7);
      expect(await db.product.count()).toBeGreaterThanOrEqual(5); expect(await db.restaurantTable.count()).toBeGreaterThan(2); expect(await db.orderItem.count()).toBe(2);
      expect(await db.customer.count()).toBe(3); expect(await db.stockItem.count()).toBe(3);
      await request(server).post('/identity/demo-login').send({ employeeId: randomUUID() }).expect(401);
      const login = await request(server).post('/identity/demo-login').send({ employeeId: demoEmployees[0].id }).expect(204);
      const cookie = login.headers['set-cookie'][0].split(';')[0];
      expect((await request(server).get('/identity/me').set('Cookie', cookie).expect(200)).body.roles).toEqual(['MANAGER']);
      expect((await request(server).get('/catalog').set('Cookie', cookie).expect(200)).body.length).toBeGreaterThanOrEqual(5);
      const drawers = (await request(server).get('/cash-drawers').set('Cookie', cookie).expect(200)).body;
      const occupied = drawers.find((d: { shift: unknown }) => d.shift);
      const withdrawal = { requestId: randomUUID(), amountInCents: 1000, expectedBalanceInCents: 10000, expectedShiftId: occupied.shift.id, reason: 'Sangria fictícia' };
      await request(server).post(`/cash-drawers/${occupied.id}/withdrawals`).set('Cookie', cookie).send(withdrawal).expect(201);
      await request(server).post(`/cash-drawers/${occupied.id}/withdrawals`).set('Cookie', cookie).send(withdrawal).expect(201);
      expect((await request(server).get('/cash-drawers').set('Cookie', cookie).expect(200)).body.find((d: { id: string }) => d.id === occupied.id).balanceInCents).toBe(9000);
      expect((await request(server).get('/operations/kitchen').set('Cookie', cookie).expect(200)).body).toHaveLength(1);
      expect((await request(server).get('/operations/bar').set('Cookie', cookie).expect(200)).body).toHaveLength(1);
      expect((await request(server).get('/customers?search=cliente').set('Cookie', cookie).expect(200)).body).toHaveLength(3);
      const freeTable = await db.restaurantTable.findFirstOrThrow({ where: { sessions: { none: {} } } });
      const newOrder = { requestId: randomUUID(), tableId: freeTable.id, tabs: [{ number: '103', items: [{ productId: 'soda-01', quantity: 2, requestedBy: '103', participants: ['103'], modifiers: [], ingredients: [] }] }] };
      await request(server).post('/service-sessions').set('Cookie', cookie).send(newOrder).expect(201);
      await request(server).post('/service-sessions').set('Cookie', cookie).send(newOrder).expect(201);
      expect(await db.orderItem.count()).toBe(3);
      const cashierLogin = await request(server).post('/identity/demo-login').send({ employeeId: demoEmployees[1].id }).expect(204);
      const cashierCookie = cashierLogin.headers['set-cookie'][0].split(';')[0];
      const tab = await db.registeredTab.findUniqueOrThrow({ where: { number: '103' } });
      const pay = { requestId: randomUUID(), openedAt: tab.openedAt.toISOString(), expectedBalanceInCents: 1400, method: 'CASH', amountInCents: 1400 };
      await request(server).post('/checkout/103').set('Cookie', cashierCookie).send(pay).expect(201);
      await request(server).post('/checkout/103').set('Cookie', cashierCookie).send(pay).expect(201);
      expect((await db.registeredTab.findUniqueOrThrow({ where: { number: '103' } })).closedAt).not.toBeNull();
      await request(server).get('/cash-drawers').set('Cookie', cashierCookie).expect(403);
      const date = new Date(Date.now() + 3600000), end = new Date(date.getTime() + 3600000);
      await request(server).post('/reception/schedule').set('Cookie', cookie).send({ kind: 'APPOINTMENT', status: 'PLANNED', title: 'Reunião fictícia', startsAt: date.toISOString(), endsAt: end.toISOString(), notes: '', sectors: [] }).expect(201);
      const event = await request(server).post('/reception/schedule').set('Cookie', cookie).send({ kind: 'EVENT', status: 'PLANNED', title: 'Evento fictício', startsAt: date.toISOString(), endsAt: end.toISOString(), notes: '', sectors: [freeTable.sector] }).expect(201);
      expect((await db.scheduleEntry.findUniqueOrThrow({ where: { id: event.body.id } })).sectors).toEqual([freeTable.sector]);
      await expect(db.cashShift.create({ data: { requestId: randomUUID(), drawerId: occupied.id, employeeId: demoEmployees[0].id, employeeName: 'Gerente', openingInCents: 0 } })).rejects.toMatchObject({ code: 'P2002' });
      const rollback = new Error('rollback SQLite');
      await expect(db.$transaction(async (tx) => { await tx.product.update({ where: { id: 'burger-01' }, data: { name: 'Não deve persistir' } }); throw rollback; })).rejects.toBe(rollback);
      expect((await db.product.findUniqueOrThrow({ where: { id: 'burger-01' } })).name).toBe('Hambúrguer da casa');
      await request(server).post('/identity/login').send({ username: 'demo.gerente', password: 'anything' }).expect(403);
      const newDb = new PrismaService(new ConfigService({ RMS_DEMO_MODE: 'true', RMS_DEMO_DB_PATH: join(dir, 'other.db') }));
      try { await newDb.onModuleInit(); expect((await new IdentityService(newDb).employee(cookie.split('=')[1])).roles).toEqual(['MANAGER']); expect(await newDb.cashDrawerAdjustment.count()).toBe(0); } finally { await newDb.onModuleDestroy(); }
      for (const profile of demoEmployees) {
        const response = await request(server).post('/identity/demo-login').send({ employeeId: profile.id }).expect(204);
        expect((await request(server).get('/identity/me').set('Cookie', response.headers['set-cookie'][0].split(';')[0]).expect(200)).body.roles).toEqual(profile.roles);
      }
      await request(server).post('/identity/logout').set('Cookie', cookie).expect(204);
      await app.close();
      const reopened = new PrismaService(config);
      try {
        await reopened.onModuleInit(); expect(await reopened.orderItem.count()).toBe(3);
        expect((await new CashShiftService(reopened).state(demoEmployees[1].id)).shift?.expectedCashInCents).toBe(10400);
        expect(await reopened.employee.count()).toBe(7);
      } finally { await reopened.onModuleDestroy(); }
    } finally { try { await app.close(); } finally { rmSync(dir, { recursive: true, force: true }); } }
  }, 45000);
});
