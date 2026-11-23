import { describe, expect, it } from 'vitest';
import { product, item } from '../../../test/fixtures/catalog.js';
import { priceItem, groupPricedItems } from './pricing.js';
const ingredient = (id: string, standard = true, removable = true, addonInCents: number | null = 150) => ({ productId: 'burger', ingredientId: id, standard, removable, addonInCents, ingredient: { id, name: id, active: true } });
const catalog = () => product({
  variants: [{ id: 'large', name: 'Grande', priceDeltaInCents: 200, productId: 'burger' }],
  containers: [{ id: 'plate', name: 'Prato' }],
  ingredients: [ingredient('onion'), ingredient('cheese'), ingredient('bread', true, false, null), ingredient('pickle', false)],
  modifierGroups: [{ id: 'point', name: 'Ponto', minSelections: 1, maxSelections: 1, options: [{ id: 'rare', groupId: 'point', name: 'Mal passado', priceDeltaInCents: 50 }, { id: 'well', groupId: 'point', name: 'Bem passado', priceDeltaInCents: 0 }] }],
});
const choice = { groupId: 'point', optionId: 'rare' };
const configured = () => item({ quantity: 3, participants: ['1', '2'], variantId: 'large', containerId: 'plate', notes: '  Sem sal  ', ingredients: [{ ingredientId: 'onion', action: 'REMOVE' }, { ingredientId: 'cheese', action: 'ADD', quantity: 2 }], modifiers: [choice] });
describe('Preços e configurações de produtos', () => {
  it('calcula adicionais por unidade, variação e modificador usando preços do catálogo', () => {
    const result = priceItem(configured(), catalog());
    expect(result).toMatchObject({ quantity: 3, unitPriceInCents: 1551, productName: 'Hambúrguer', variantName: 'Grande', containerName: 'Prato', notes: 'Sem sal', participants: [{ number: '1', amountInCents: 2327 }, { number: '2', amountInCents: 2326 }] });
    expect(result.ingredients).toEqual([expect.objectContaining({ action: 'REMOVE', priceInCents: 0 }), expect.objectContaining({ action: 'ADD', quantity: 2, priceInCents: 150 })]);
    expect(result.modifiers[0]).toMatchObject({ groupName: 'Ponto', optionName: 'Mal passado', priceDeltaInCents: 50 });
  });
  it.each([
    ['variação', { variantId: 'unknown' }, 'Variação'],
    ['recipiente', { containerId: 'unknown' }, 'Recipiente'],
    ['ingrediente', { ingredients: [{ ingredientId: 'unknown', action: 'REMOVE' }] }, 'Ingrediente'],
    ['remoção não permitida', { ingredients: [{ ingredientId: 'bread', action: 'REMOVE' }] }, 'Remoção'],
    ['remoção de adicional', { ingredients: [{ ingredientId: 'pickle', action: 'REMOVE' }] }, 'Remoção'],
    ['quantidade na remoção', { ingredients: [{ ingredientId: 'onion', action: 'REMOVE', quantity: 1 }] }, 'Remoção'],
    ['adicional não permitido', { ingredients: [{ ingredientId: 'bread', action: 'ADD', quantity: 1 }] }, 'Adicional'],
    ['ingrediente duplicado', { ingredients: [{ ingredientId: 'cheese', action: 'ADD', quantity: 1 }, { ingredientId: 'cheese', action: 'ADD', quantity: 2 }] }, 'duplicada'],
    ['grupo inexistente', { modifiers: [{ groupId: 'unknown', optionId: 'rare' }] }, 'Modificador'],
    ['opção incompatível', { modifiers: [{ groupId: 'point', optionId: 'unknown' }] }, 'Modificador'],
    ['opção duplicada', { modifiers: [choice, choice] }, 'duplicado'],
    ['obrigatório ausente', { modifiers: [] }, 'Quantidade'],
    ['opções excedidas', { modifiers: [choice, { groupId: 'point', optionId: 'well' }] }, 'Quantidade'],
  ])('rejeita %s', (_label, override, message) => {
    const dto = Object.assign(configured(), override) as ReturnType<typeof item>;
    expect(() => priceItem(dto, catalog())).toThrow(message);
  });
  it.each([[-1, 1], [2147483647, 2], [1.5, 1]])('rejeita total inválido com preço %s e quantidade %s', (priceInCents, quantity) => {
    expect(() => priceItem(item({ quantity }), product({ priceInCents }))).toThrow('Total');
  });
  it('preserva o centavo de cada lançamento no rateio e exige alocações compatíveis', () => {
    const result = priceItem(item({ quantity: 2, participants: ['1', '2'], allocations: [1, 1] }), product());
    expect(result.participants.map((share) => share.amountInCents)).toEqual([1002, 1000]);
    expect(() => priceItem(item({ quantity: 2, allocations: [1] }), product())).toThrow('rateio');
  });
});
describe('Agrupamento de produtos no backend', () => {
  const priced = () => ({ ...priceItem(configured(), catalog()), requestedById: 'requester' });
  it('agrupa configurações em qualquer ordem, soma quantidade e preserva divisão financeira', () => {
    const first = priced(), second = priced(); second.ingredients.reverse();
    const grouped = groupPricedItems([first, second]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].quantity).toBe(6);
    expect(grouped[0].participants.map((share) => share.amountInCents)).toEqual([4654, 4652]);
  });
  it.each(['requestedById', 'notes', 'variantId', 'containerId'] as const)('não agrupa diferenças em %s', (field) => {
    expect(groupPricedItems([priced(), { ...priced(), [field]: 'different' }])).toHaveLength(2);
  });
  it('separa quantidades de adicionais, opções e participantes distintos', () => {
    const extra = priced(); extra.ingredients[1].quantity = 3;
    const modifier = priced(); modifier.modifiers[0].optionId = 'well';
    const participant = priced(); participant.participants[0].number = '3';
    expect(groupPricedItems([priced(), extra, modifier, participant])).toHaveLength(4);
  });
  it('rejeita overflow ao somar grupos', () => {
    const first = priced(), second = priced(); first.quantity = 2147483647;
    expect(() => groupPricedItems([first, second])).toThrow('Total do grupo');
  });
});
