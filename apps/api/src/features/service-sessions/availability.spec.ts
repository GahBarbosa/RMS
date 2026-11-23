import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AvailabilityDto } from '../checkout/availability.controller.js';
import { priceItem, catalogRelations } from './pricing.js';
import type { Prisma } from '../../generated/prisma/client.js';

const product: Prisma.ProductGetPayload<{ include: typeof catalogRelations }> = {
  id: 'test', name: 'Hambúrguer', active: true, station: 'KITCHEN',
  description: null, image: '', priceInCents: 1000, categoryId: 'test',
  category: { id: 'test', name: 'Teste' }, variants: [], containers: [], modifierGroups: [],
  ingredients: [{
    productId: 'test', ingredientId: 'bread', standard: true, removable: false, addonInCents: null,
    ingredient: { id: 'bread', name: 'Pão', active: true },
  }],
};
const item = { productId: 'test', quantity: 1, requestedBy: '1', participants: ['1'], ingredients: [], modifiers: [] };

describe('Disponibilidade de venda', () => {
  it('permite produto ativo com ingredientes ativos', () => {
    expect(priceItem(item, product).unitPriceInCents).toBe(1000);
  });
  it('bloqueia produto desativado', () => {
    expect(() => priceItem(item, { ...product, active: false })).toThrow('indisponível');
  });
  it('bloqueia produtos vinculados a ingrediente desativado', () => {
    const blocked = { ...product, ingredients: product.ingredients.map((entry) => ({
      ...entry, ingredient: { ...entry.ingredient, active: false },
    })) };
    expect(() => priceItem(item, blocked)).toThrow('indisponível');
    expect(() => priceItem(item, product)).not.toThrow();
  });
  it('exige booleano explícito para alterar disponibilidade', async () => {
    for (const active of ['false', 0, null, undefined]) {
      expect(await validate(plainToInstance(AvailabilityDto, { active }))).not.toHaveLength(0);
    }
    expect(await validate(plainToInstance(AvailabilityDto, { active: false }))).toHaveLength(0);
  });
});
