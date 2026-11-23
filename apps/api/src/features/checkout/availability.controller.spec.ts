import { describe, expect, it, vi } from 'vitest';
import { AvailabilityController } from './availability.controller.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
function setup() {
  const db = {
    product: { findMany: vi.fn().mockResolvedValue([
      { id: 'available', active: true, ingredients: [] },
      { id: 'manual', active: false, ingredients: [{ ingredient: { name: 'Queijo', active: true } }] },
      { id: 'blocked', active: true, ingredients: [{ ingredient: { name: 'Pão', active: false } }, { ingredient: { name: 'Queijo', active: true } }] },
    ]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    ingredient: { findMany: vi.fn().mockResolvedValue([{ id: 'bread', active: false, products: [{ productId: 'a' }, { productId: 'b' }] }]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  return { db, controller: new AvailabilityController(db as unknown as PrismaService) };
}
describe('Controle de disponibilidade', () => {
  it('distingue bloqueio manual e por insumo sem reativar produtos automaticamente', async () => {
    const { controller } = setup();
    expect(await controller.list()).toEqual({ products: [
      { id: 'available', active: true, available: true, blockedBy: [] },
      { id: 'manual', active: false, available: false, blockedBy: [] },
      { id: 'blocked', active: true, available: false, blockedBy: ['Pão'] },
    ], ingredients: [{ id: 'bread', active: false, productCount: 2 }] });
  });
  it.each([true, false])('altera produto explicitamente para %s', async (active) => {
    const { controller, db } = setup();
    expect(await controller.product('burger', { active })).toEqual({ id: 'burger', active });
    expect(db.product.updateMany).toHaveBeenCalledWith({ where: { id: 'burger' }, data: { active } });
  });
  it.each([true, false])('altera ingrediente explicitamente para %s sem mudar cadastro do produto', async (active) => {
    const { controller, db } = setup();
    expect(await controller.ingredient('bread', { active })).toEqual({ id: 'bread', active });
    expect(db.product.updateMany).not.toHaveBeenCalled();
  });
  it('diferencia produto e ingrediente inexistentes', async () => {
    const { controller, db } = setup();
    db.product.updateMany.mockResolvedValueOnce({ count: 0 });
    db.ingredient.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.product('unknown', { active: false })).rejects.toThrow('Produto não encontrado');
    await expect(controller.ingredient('unknown', { active: false })).rejects.toThrow('Ingrediente não encontrado');
  });
});
