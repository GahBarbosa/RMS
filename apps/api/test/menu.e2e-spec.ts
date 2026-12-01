import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { MenuController } from '../src/features/menu/menu.controller.js';
import { MenuService } from '../src/features/menu/menu.service.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { IdentityService } from '../src/features/identity/identity.service.js';
import { AccessGuard } from '../src/features/identity/access.guard.js';
import { priceItem, catalogRelations } from '../src/features/service-sessions/pricing.js';
describe.skipIf(process.env.RMS_MENU_DB_TEST !== '1')('Cardápio API/PostgreSQL', () => {
  it('cadastra catálogo completo, edita, calcula preço e reverte transação inválida', async () => {
    await ConfigModule.forRoot({ envFilePath: ['.env', '../../.env'] });
    const db = new PrismaService(new ConfigService()); const rollback = new Error('rollback fixtures');
    let app: INestApplication<App> | undefined; let role = 'MANAGER'; const id = randomUUID();
    try {
      await expect(db.$transaction(async (tx) => {
        const transactional = new Proxy(tx, { get(target, key) { if (key === 'onModuleDestroy') return undefined; if (key !== '$transaction') return Reflect.get(target, key); return async (work: (client: typeof tx) => unknown) => { await tx.$executeRawUnsafe('SAVEPOINT menu_request'); try { const result = await work(tx); await tx.$executeRawUnsafe('RELEASE SAVEPOINT menu_request'); return result; } catch (e) { await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT menu_request'); throw e; } }; } });
        const mod = await Test.createTestingModule({ controllers: [MenuController], providers: [MenuService, AccessGuard, { provide: PrismaService, useValue: transactional }, { provide: IdentityService, useValue: { employee: async () => ({ id: 'operator', roles: [role] }) } }] }).compile();
        app = mod.createNestApplication(); app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })); app.useGlobalGuards(mod.get(AccessGuard)); await app.init(); const server = app.getHttpServer();
        for (const kind of ['categories', 'ingredients', 'containers']) await request(server).put(`/menu/${kind}/${id}`).send({ name: 'Teste' }).expect(200);
        await request(server).put(`/menu/modifier-groups/${id}`).send({ name: 'Ponto', minSelections: 1, maxSelections: 1, options: [{ id, name: 'Ao ponto', priceDeltaInCents: 100 }] }).expect(200);
        const payload = { name: 'Hambúrguer', description: 'Teste', image: '', active: true, station: 'KITCHEN', categoryId: id, priceInCents: 3000, variants: [{ id, name: 'Grande', priceDeltaInCents: 500 }], containerIds: [id], modifierGroupIds: [id], ingredients: [{ ingredientId: id, standard: true, removable: true, addonInCents: 200 }] };
        await request(server).put(`/menu/products/${id}`).send(payload).expect(200);
        await request(server).put(`/menu/products/${id}`).send(payload).expect(200);
        const product = await tx.product.findUniqueOrThrow({ where: { id }, include: catalogRelations });
        expect(priceItem({ productId: id, quantity: 3, variantId: id, containerId: id, requestedBy: '1', participants: [], ingredients: [{ ingredientId: id, action: 'ADD', quantity: 2 }], modifiers: [{ groupId: id, optionId: id }] }, product).unitPriceInCents).toBe(4000);
        await request(server).put(`/menu/products/${id}`).send({ ...payload, name: 'Não deve salvar', categoryId: 'missing' }).expect(400);
        expect((await tx.product.findUniqueOrThrow({ where: { id } })).name).toBe('Hambúrguer');
        await request(server).put(`/menu/products/${id}`).send({ ...payload, active: false, priceInCents: 4000 }).expect(200);
        expect((await request(server).get('/menu').expect(200)).body.products.find((p: { id: string }) => p.id === id)).toMatchObject({ active: false, priceInCents: 4000 });
        role = 'CASHIER'; await request(server).get('/menu').expect(403); await request(server).put(`/menu/products/${id}`).send(payload).expect(403);
        throw rollback;
      }, { timeout: 30000 })).rejects.toBe(rollback);
      expect(await db.product.findUnique({ where: { id } })).toBeNull();
    } finally { await app?.close(); await db.$disconnect(); }
  }, 45000);
});
