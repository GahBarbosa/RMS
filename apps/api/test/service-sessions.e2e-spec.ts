import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { ServiceSessionsModule } from '../src/features/service-sessions/service-sessions.module.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'Service sessions (PostgreSQL)',
  () => {
    let app: INestApplication<App>;
    let db: PrismaService;
    const testNumbers = Array.from(new Set(
      Array.from({ length: 3 }, () => String(randomInt(100000, 900000))),
    ));
    if (testNumbers.length !== 3) throw new Error('Números de teste repetidos.');
    const [firstTab, secondTab, thirdTab] = testNumbers;
    let createdTabs = false;
    const tableId = `test-${randomUUID()}`;

    beforeAll(async () => {
      process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
      const module = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true }),
          ServiceSessionsModule,
        ],
      }).compile();
      app = module.createNestApplication();
      app.useGlobalPipes(
        new ValidationPipe({
          transform: true,
          whitelist: true,
          forbidNonWhitelisted: true,
        }),
      );
      await app.init();
      db = app.get(PrismaService);
      await db.registeredTab.createMany({
        data: testNumbers.map((number) => ({
          number, customerName: 'Cliente de teste', customerPhone: '11999999999',
        })),
      });
      createdTabs = true;
      await db.restaurantTable.create({
        data: { id: tableId, name: 'Teste', sector: 'Teste' },
      });
    });

    afterAll(async () => {
      if (!app) return;
      try {
        await db.$transaction(async (tx) => {
          const items = { item: { order: { session: { tableId } } } };
          await tx.orderItemParticipant.deleteMany({ where: items });
          await tx.orderItemIngredient.deleteMany({ where: items });
          await tx.orderItemModifier.deleteMany({ where: items });
          await tx.orderItem.deleteMany({
            where: { order: { session: { tableId } } },
          });
          await tx.order.deleteMany({ where: { session: { tableId } } });
          await tx.tab.deleteMany({ where: { session: { tableId } } });
          await tx.serviceSession.deleteMany({ where: { tableId } });
          await tx.restaurantTable.deleteMany({ where: { id: tableId } });
          if (createdTabs) await tx.registeredTab.deleteMany({ where: { number: { in: testNumbers } } });
        });
      } finally {
        await app.close();
      }
    });

    function payload() {
      return {
        requestId: randomUUID(),
        tableId,
        tabs: [
          {
            number: firstTab,
            items: [
              {
                productId: 'burger-01',
                quantity: 3,
                requestedBy: firstTab,
                participants: [firstTab, secondTab],
                modifiers: [{ groupId: 'meat-point', optionId: 'medium' }],
                ingredients: [
                  { ingredientId: 'queijo', action: 'REMOVE' },
                  { ingredientId: 'cheese', action: 'ADD', quantity: 2 },
                ],
              },
            ],
          },
          { number: secondTab, items: [] },
        ],
      };
    }

    it('allows lookup of an open tab and rejects unregistered tabs', async () => {
      await request(app.getHttpServer())
        .get(`/open-tabs/${firstTab}`)
        .expect(200, { number: firstTab });
      await request(app.getHttpServer()).get('/open-tabs/999999').expect(404);
      const body = payload();
      body.tabs[1].number = '999999';
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send(body)
        .expect(400);
      expect(
        await db.serviceSession.count({ where: { requestId: body.requestId } }),
      ).toBe(0);
    });

    it('rejects invalid nested quantities and rolls back an incompatible ingredient', async () => {
      const body = payload();
      const ingredient = body.tabs[0].items[0].ingredients[1];
      ingredient.quantity = 0;
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send(body)
        .expect(400);
      ingredient.quantity = 2;
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send(body)
        .expect(400);
      expect(
        await db.serviceSession.count({ where: { requestId: body.requestId } }),
      ).toBe(0);
    });

    it('persists quantities, snapshots and shares once under concurrent retries', async () => {
      const body = payload();
      body.tabs[0].items[0].ingredients[0].ingredientId = 'cebola';
      const [itemToSplit] = body.tabs[0].items;
      body.tabs[0].items = [
        { ...itemToSplit, quantity: 2 },
        { ...itemToSplit, quantity: 1 },
      ];
      const send = () =>
        request(app.getHttpServer())
          .post('/service-sessions')
          .send(body)
          .expect(201);
      const [first, second] = await Promise.all([send(), send()]);
      expect(first.body).toEqual(second.body);
      const session = await db.serviceSession.findUniqueOrThrow({
        where: { requestId: body.requestId },
        include: {
          tabs: true,
          orders: {
            include: {
              items: { include: { participants: true, ingredients: true } },
            },
          },
        },
      });
      expect(session.tabs).toHaveLength(2);
      expect(session.orders).toHaveLength(1);
      expect(session.orders[0].items).toHaveLength(1);
      const item = session.orders[0].items[0];
      expect(item).toMatchObject({
        quantity: 3,
        productName: 'Hambúrguer da casa',
        unitPriceInCents: 4300,
      });
      expect(item.ingredients).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ ingredientId: 'cheese', quantity: 2 }),
        ]),
      );
      expect(
        item.participants.map(({ amountInCents }) => amountInCents),
      ).toEqual([6450, 6450]);
      body.tabs[0].items[0].quantity = 4;
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send(body)
        .expect(409);
      const repeat = {
        ...body,
        requestId: randomUUID(),
        tabs: [
          {
            number: secondTab,
            items: [
              {
                productId: 'fries-01',
                quantity: 1,
                requestedBy: secondTab,
                participants: [secondTab],
                modifiers: [],
                ingredients: [],
              },
            ],
          },
        ],
      };
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send({ ...repeat, tableId: 'table-01' })
        .expect(409);
      const next = await request(app.getHttpServer())
        .post('/service-sessions')
        .send(repeat)
        .expect(201);
      expect(next.body.id).toBe(session.id);
      const late = {
        ...repeat,
        requestId: randomUUID(),
        tabs: [
          {
            number: thirdTab,
            items: [
              {
                ...repeat.tabs[0].items[0],
                requestedBy: thirdTab,
                participants: [thirdTab],
              },
            ],
          },
        ],
      };
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send(late)
        .expect(201);
      await request(app.getHttpServer())
        .post('/service-sessions')
        .send(late)
        .expect(201);
      expect(await db.order.count({ where: { sessionId: session.id } })).toBe(
        3,
      );
      const tables = await request(app.getHttpServer())
        .get('/tables')
        .expect(200);
      expect(tables.body).toContainEqual(
        expect.objectContaining({
          id: tableId,
          status: 'OCCUPIED',
          tabNumbers: [...testNumbers].sort(),
        }),
      );
    });
  },
);
