import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { MenuProductDto, MenuModifierGroupDto } from './menu.dto.js';
import { validateMenuProduct, validateMenuGroup, MenuService } from './menu.service.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
const product = { name: 'Hambúrguer', description: '', image: '', categoryId: 'c', priceInCents: 3500, station: 'KITCHEN' as const, active: true, variants: [], containerIds: [], ingredients: [], modifierGroupIds: [] };
describe('Cadastro do cardápio', () => {
  it('valida produto e personalizações aninhadas', async () => {
    expect(await validate(plainToInstance(MenuProductDto, product))).toHaveLength(0);
    for (const patch of [{ priceInCents: 1.5 }, { priceInCents: -1 }, { name: ' ' }, { station: 'NONE' }, { image: 'javascript:alert(1)' }, { ingredients: [{ ingredientId: 'i', standard: true, removable: true, addonInCents: -1 }] }]) expect(await validate(plainToInstance(MenuProductDto, { ...product, ...patch }))).not.toHaveLength(0);
  });
  it('não aceita ingredientes duplicados, remoção fora da composição ou adicional sem preço', () => {
    const link = { ingredientId: 'i', standard: true, removable: true, addonInCents: null };
    expect(() => validateMenuProduct({ ...product, ingredients: [link, link] })).toThrow('duplicadas');
    expect(() => validateMenuProduct({ ...product, ingredients: [{ ...link, standard: false }] })).toThrow('removíveis');
    expect(() => validateMenuProduct({ ...product, ingredients: [{ ...link, standard: false, removable: false }] })).toThrow('preço');
    expect(() => validateMenuProduct({ ...product, ingredients: [{ ...link, standard: false, removable: false, addonInCents: 0 }] })).not.toThrow();
  });
  it('valida limites e opções de modificadores obrigatórios', async () => {
    const group = { name: 'Ponto', minSelections: 1, maxSelections: 1, options: [{ id: 'o', name: 'Ao ponto', priceDeltaInCents: 0 }] };
    expect(await validate(plainToInstance(MenuModifierGroupDto, group))).toHaveLength(0);
    expect(() => validateMenuGroup(group)).not.toThrow();
    expect(() => validateMenuGroup({ ...group, maxSelections: 2 })).toThrow('máximo');
    expect(() => validateMenuGroup({ ...group, options: [...group.options, ...group.options] })).toThrow('duplicadas');
  });
  it('protege variações já utilizadas e não grava um produto parcial', async () => {
    const tx = { category: { count: vi.fn().mockResolvedValue(1) }, container: { count: vi.fn().mockResolvedValue(0) }, ingredient: { count: vi.fn().mockResolvedValue(0) }, modifierGroup: { count: vi.fn().mockResolvedValue(0) }, variant: { count: vi.fn().mockResolvedValue(1) }, product: { upsert: vi.fn() } };
    const service = new MenuService({ $transaction: async (work: (tx: unknown) => unknown) => work(tx) } as unknown as PrismaService);
    await expect(service.saveProduct('p', product)).rejects.toThrow('já foi vendida'); expect(tx.product.upsert).not.toHaveBeenCalled();
  });
});
