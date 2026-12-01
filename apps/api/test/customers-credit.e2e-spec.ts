import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CustomersController } from '../src/features/customers/customers.controller.js';
import { CheckoutController } from '../src/features/checkout/checkout.controller.js';
import { OperationsController } from '../src/features/operations/operations.controller.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';
import { Prisma } from '../src/generated/prisma/client.js';

// Explicit opt-in. All fixtures and writes are rolled back, including on assertion failure.
describe.skipIf(process.env.RMS_CREDIT_DB_TEST !== '1')('Clientes e fiado — API e PostgreSQL', () => {
  it('cadastra, reutiliza dados, encerra com pagamento parcial, recebe dívida e desfaz os dados de teste', async () => {
    await ConfigModule.forRoot({ envFilePath: ['.env', '../../.env'] });
    const db = new PrismaService(new ConfigService());
    const suffix = randomUUID(), employeeId = randomUUID(), customerId = randomUUID();
    const rollback = new Error('rollback intencional dos dados do teste');
    let app: INestApplication<App> | undefined;
    let roles = ['RECEPTION'];
    try {
      await expect(db.$transaction(async (tx) => {
        await tx.employee.create({ data: { id: employeeId, username: suffix, name: 'Operador de teste', passwordHash: 'test', roles: ['MANAGER'] } });
        const drawer = await tx.cashDrawer.create({ data: { name: randomUUID(), requestId: randomUUID(), balanceInCents: 0 } });
        const cashShift = await tx.cashShift.create({ data: { drawerId: drawer.id, drawerName: drawer.name, employeeId, employeeName: 'Operador de teste', requestId: randomUUID(), openingInCents: 0 } });
        const transactional = new Proxy(tx, { get(target, key) { if (key === 'onModuleDestroy') return undefined; return key === '$transaction' ? (callback: (value: typeof tx) => unknown) => callback(tx) : Reflect.get(target, key); } }) as unknown as PrismaService;
        const module = await Test.createTestingModule({ controllers: [CustomersController, CheckoutController, OperationsController], providers: [AccessGuard, { provide: PrismaService, useValue: transactional }, { provide: IdentityService, useValue: { employee: async () => ({ id: employeeId, roles }) } }] }).compile();
        app = module.createNestApplication();
        app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
        app.useGlobalGuards(module.get(AccessGuard));
        await app.init();
        const server = app.getHttpServer();
        const customer = await request(server).post('/customers').send({ name: 'Cliente integração', phone: '119' + String(Date.now()).slice(-8) }).expect(201);
        // Give the fixture a known ID for rollback verification.
        await tx.customer.update({ where: { id: customer.body.id }, data: { id: customerId } });
        const number = suffix;
        // Controller requires numeric public tab numbers; choose an unused number in this transaction.
        let tabNumber = String(Math.floor(100000 + Math.random() * 899999));
        while (await tx.registeredTab.findUnique({ where: { number: tabNumber } })) tabNumber = String(Math.floor(100000 + Math.random() * 899999));
        await request(server).post('/operations/tabs').send({ number: tabNumber, customerId }).expect(204);
        const registered = await tx.registeredTab.findUniqueOrThrow({ where: { number: tabNumber } });
        expect(registered.customerName).toBe('Cliente integração');
        const table = await tx.restaurantTable.create({ data: { id: number, name: 'Mesa teste', sector: 'Teste' } });
        const category = await tx.category.create({ data: { id: suffix, name: 'Teste' } });
        const product = await tx.product.create({ data: { id: suffix, name: 'Produto teste', image: '', categoryId: category.id, priceInCents: 1500 } });
        const session = await tx.serviceSession.create({ data: { requestId: randomUUID(), requestHash: 'test', tableId: table.id, tableName: table.name } });
        const tab = await tx.tab.create({ data: { number: tabNumber, sessionId: session.id } });
        const order = await tx.order.create({ data: { sessionId: session.id, requestId: randomUUID(), requestHash: 'test', createdByName: 'Garçom teste' } });
        await tx.orderItem.create({ data: { orderId: order.id, requestedById: tab.id, productId: product.id, productName: product.name, quantity: 1, unitPriceInCents: 1500, participants: { create: { tabId: tab.id, amountInCents: 1500 } } } });
        roles = ['CASHIER'];
        const openedAt = registered.openedAt.toISOString();
        await request(server).post(`/checkout/${tabNumber}`).send({ openedAt, requestId: randomUUID(), method: 'PIX', amountInCents: 500, expectedBalanceInCents: 1500 }).expect(201);
        const payload = { openedAt, requestId: randomUUID(), expectedBalanceInCents: 1000 };
        await request(server).post(`/checkout/${tabNumber}/close-credit`).send(payload).expect(201);
        await request(server).post(`/checkout/${tabNumber}/close-credit`).send(payload).expect(201);
        expect(await tx.customerDebt.count({ where: { customerId } })).toBe(1);
        expect((await tx.registeredTab.findUniqueOrThrow({ where: { number: tabNumber } })).closedAt).not.toBeNull();
        expect((await tx.serviceSession.findUniqueOrThrow({ where: { id: session.id } })).closedAt).not.toBeNull();
        const cleaning = await tx.restaurantTable.findUniqueOrThrow({ where: { id: table.id } });
        expect(cleaning.occupancy).toBe('CLEANING');
        expect(cleaning.availableAt!.getTime() - Date.now()).toBeGreaterThan(290000);
        roles = ['RECEPTION'];
        await request(server).get('/customers/accounts').expect(403);
        roles = ['MANAGER'];
        const detail = await request(server).get(`/customers/${customerId}/account`).expect(200);
        expect(detail.body.balanceInCents).toBe(-1000);
        expect(detail.body.closings[0].itemsSnapshot[0]).toMatchObject({ productName: 'Produto teste', orderedAt: order.createdAt.toISOString() });
        expect(detail.body.closings[0].payments[0].amountInCents).toBe(500);
        await request(server).post(`/checkout/history/${detail.body.closings[0].id}/reactivate`).expect(201);
        expect((await request(server).get(`/customers/${customerId}/account`).expect(200)).body.balanceInCents).toBe(-1000);
        const debtId = detail.body.closings[0].debt.id;
        const receipt = { requestId: randomUUID(), method: 'CASH', amountInCents: 400, expectedBalanceInCents: 1000 };
        await request(server).post(`/customers/debts/${debtId}/payments`).send(receipt).expect(201);
        await request(server).post(`/customers/debts/${debtId}/payments`).send(receipt).expect(201);
        expect((await tx.customerDebt.findUniqueOrThrow({ where: { id: debtId } })).paidInCents).toBe(400);
        await request(server).post(`/customers/debts/${debtId}/payments`).send({ ...receipt, requestId: randomUUID(), amountInCents: 700, expectedBalanceInCents: 600 }).expect(400);
        await request(server).post(`/customers/debts/${debtId}/payments`).send({ ...receipt, requestId: randomUUID(), amountInCents: 600, expectedBalanceInCents: 600 }).expect(201);
        expect((await request(server).get(`/customers/${customerId}/account`).expect(200)).body.balanceInCents).toBe(0);
        const receipts = await tx.customerDebtReceipt.findMany({ where: { debtId } });
        expect(receipts).toHaveLength(2);
        expect(receipts.every((receipt) => receipt.cashShiftId === cashShift.id)).toBe(true);
        throw rollback;
      }, { timeout: 30000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable })).rejects.toBe(rollback);
      expect(await db.customer.findUnique({ where: { id: customerId } })).toBeNull();
      expect(await db.employee.findUnique({ where: { id: employeeId } })).toBeNull();
    } finally { try { await app?.close(); } finally { await db.$disconnect(); } }
  }, 40000);
});
