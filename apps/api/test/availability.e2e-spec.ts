import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AvailabilityController } from '../src/features/checkout/availability.controller.js';
import { CatalogController } from '../src/features/service-sessions/catalog.controller.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { priceItem, catalogRelations } from '../src/features/service-sessions/pricing.js';

describe.skipIf(!process.env.TEST_DATABASE_URL)('Disponibilidade (PostgreSQL e API)', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  const id = randomUUID();
  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [AvailabilityController, CatalogController],
      providers: [PrismaService],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
    db = app.get(PrismaService);
    await db.category.create({ data: { id, name: 'Teste disponibilidade' } });
    await db.ingredient.create({ data: { id, name: 'Insumo de teste' } });
    await db.product.create({ data: {
      id, name: 'Produto de teste', image: '', priceInCents: 100, categoryId: id,
      ingredients: { create: { ingredientId: id, standard: true, removable: false } },
    } });
  });
  afterAll(async () => {
    if (!app) return;
    try {
      await db.productIngredient.deleteMany({ where: { productId: id } });
      await db.product.deleteMany({ where: { id } });
      await db.ingredient.deleteMany({ where: { id } });
      await db.category.deleteMany({ where: { id } });
    } finally { await app.close(); }
  });
  it('persiste bloqueios, filtra o catálogo e preserva bloqueio manual na reativação', async () => {
    const server = app.getHttpServer();
    await request(server).patch(`/checkout/availability/ingredients/${id}`).send({ active: 'false' }).expect(400);
    await request(server).patch(`/checkout/availability/ingredients/${id}`).send({ active: false }).expect(200);
    expect((await db.ingredient.findUniqueOrThrow({ where: { id } })).active).toBe(false);
    const catalog = await request(server).get('/catalog').expect(200);
    expect(catalog.body.some((row: { id: string }) => row.id === id)).toBe(false);
    const product = await db.product.findUniqueOrThrow({ where: { id }, include: catalogRelations });
    expect(() => priceItem({ productId: id, quantity: 1, requestedBy: '1', participants: ['1'], ingredients: [], modifiers: [] }, product)).toThrow('indisponível');
    await request(server).patch(`/checkout/availability/products/${id}`).send({ active: false }).expect(200);
    await request(server).patch(`/checkout/availability/ingredients/${id}`).send({ active: true }).expect(200);
    const blocked = await request(server).get('/checkout/availability').expect(200);
    expect(blocked.body.products.find((row: { id: string }) => row.id === id).available).toBe(false);
    await request(server).patch(`/checkout/availability/products/${id}`).send({ active: true }).expect(200);
    const enabled = await request(server).get('/catalog').expect(200);
    expect(enabled.body.some((row: { id: string }) => row.id === id)).toBe(true);
    await request(server).patch('/checkout/availability/products/not-found').send({ active: false }).expect(404);
  });
});
