import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { CheckoutController } from '../src/features/checkout/checkout.controller.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';

describe.skipIf(!process.env.TEST_DATABASE_URL)('Histórico do caixa (PostgreSQL e API)', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  const employeeId = randomUUID();
  const number = String(randomInt(100000, 900000));
  const phone = String(randomInt(100000000, 999999999)) + '91';
  const secondPhone = String(randomInt(100000000, 999999999)) + '92';
  let roles = ['CASHIER'];
  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [CheckoutController],
      providers: [PrismaService, AccessGuard, { provide: IdentityService, useValue: { employee: async () => ({ id: employeeId, roles }) } }],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    app.useGlobalGuards(module.get(AccessGuard));
    await app.init();
    db = app.get(PrismaService);
    await db.employee.create({ data: { id: employeeId, name: 'Teste histórico', username: employeeId, passwordHash: 'test', roles: ['CASHIER'] } });
    await db.registeredTab.create({ data: { number, customerName: 'Primeiro cliente', customerPhone: phone } });
  });
  afterAll(async () => {
    if (!app) return;
    try {
      await db.paymentReceipt.deleteMany({ where: { employeeId } });
      await db.tabPayment.deleteMany({ where: { employeeId } });
      await db.registeredTab.deleteMany({ where: { number } });
      await db.employee.deleteMany({ where: { id: employeeId } });
    } finally { await app.close(); }
  });
  it('consulta cada fechamento por número e telefone sem confundir reutilizações', async () => {
    const server = app.getHttpServer();
    const registered = await db.registeredTab.findUniqueOrThrow({ where: { number } });
    const first = await request(server).post(`/checkout/${number}`).send({ method: 'PIX', amountInCents: 0, openedAt: registered.openedAt.toISOString() }).expect(201);
    await db.registeredTab.update({ where: { number }, data: { closedAt: null, openedAt: new Date(), customerName: 'Outro cliente', customerPhone: secondPhone } });
    const reopened = await db.registeredTab.findUniqueOrThrow({ where: { number } });
    await request(server).post(`/checkout/${number}`).send({ method: 'CASH', amountInCents: 0, openedAt: reopened.openedAt.toISOString() }).expect(201);
    const all = await request(server).get('/checkout/history').query({ by: 'number', value: number }).expect(200);
    expect(all.body.entries).toHaveLength(2);
    expect(new Set(all.body.entries.map((entry: { id: string }) => entry.id)).size).toBe(2);
    const byPhone = await request(server).get('/checkout/history').query({ by: 'phone', value: phone.slice(0, 2) + ' ' + phone.slice(2) }).expect(200);
    expect(byPhone.body.entries).toHaveLength(1);
    expect(byPhone.body.entries[0].customerName).toBe('Primeiro cliente');
    const detail = await request(server).get(`/checkout/history/${first.body.id}`).expect(200);
    expect(detail.body.customerPhone).toBe(phone);
    expect(detail.body.customerName).toBe('Primeiro cliente');
    expect(detail.body.itemsSnapshot).toEqual([]);
    expect(detail.body.employee.name).toBe('Teste histórico');
    await request(server).get('/checkout/history').query({ by: 'phone', value: '12' }).expect(400);
    await request(server).get('/checkout/history').query({ by: 'number', value: number, page: -1 }).expect(400);
    await request(server).get('/checkout/history/not-a-uuid').expect(400);
    await request(server).get(`/checkout/history/${randomUUID()}`).expect(404);
    roles = ['WAITER'];
    await request(server).get('/checkout/history').query({ by: 'number', value: number }).expect(403);
    await request(server).get(`/checkout/history/${first.body.id}`).expect(403);
  });
});
