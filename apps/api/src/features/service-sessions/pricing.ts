import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import type { CreateOrderItemDto } from './dto/create-service-session.dto.js';

export const catalogRelations = {
  category: true,
  variants: true,
  containers: true,
  ingredients: { include: { ingredient: true } },
  modifierGroups: { include: { options: true } },
} as const;

type CatalogProduct = Prisma.ProductGetPayload<{
  include: typeof catalogRelations;
}>;

function invalid(message: string): never {
  throw new BadRequestException(message);
}

export function priceItem(item: CreateOrderItemDto, product: CatalogProduct) {
  if (!product.active || product.ingredients.some(({ ingredient }) => !ingredient.active)) {
    invalid(`${product.name} está indisponível para venda. Atualize o pedido.`);
  }
  const variant = product.variants.find(({ id }) => id === item.variantId);
  const container = product.containers.find(
    ({ id }) => id === item.containerId,
  );
  if (item.variantId && !variant) invalid('Variação incompatível.');
  if (item.containerId && !container) invalid('Recipiente incompatível.');

  const ingredientKeys = new Set<string>();
  const ingredients = item.ingredients.map((change) => {
    const key = JSON.stringify([change.ingredientId, change.action]);
    if (ingredientKeys.has(key))
      invalid('Personalização de ingrediente duplicada.');
    ingredientKeys.add(key);
    const entry = product.ingredients.find(
      ({ ingredientId }) => ingredientId === change.ingredientId,
    );
    if (!entry) return invalid('Ingrediente incompatível.');
    if (
      change.action === 'REMOVE' &&
      (!entry.standard || !entry.removable || change.quantity !== undefined)
    ) {
      invalid('Remoção de ingrediente inválida.');
    }
    if (change.action === 'ADD' && entry.addonInCents === null)
      invalid('Adicional incompatível.');
    return {
      ingredientId: entry.ingredientId,
      ingredientName: entry.ingredient.name,
      action: change.action,
      quantity: change.quantity,
      priceInCents: change.action === 'ADD' ? (entry.addonInCents ?? 0) : 0,
    };
  });

  const modifierKeys = new Set<string>();
  const modifiers = item.modifiers.map((choice) => {
    const group = product.modifierGroups.find(
      ({ id }) => id === choice.groupId,
    );
    const option = group?.options.find(({ id }) => id === choice.optionId);
    if (!group || !option) return invalid('Modificador incompatível.');
    const key = JSON.stringify([group.id, option.id]);
    if (modifierKeys.has(key)) invalid('Modificador duplicado.');
    modifierKeys.add(key);
    return {
      groupId: group.id,
      groupName: group.name,
      optionId: option.id,
      optionName: option.name,
      priceDeltaInCents: option.priceDeltaInCents,
    };
  });
  for (const group of product.modifierGroups) {
    const count = modifiers.filter(
      ({ groupId }) => groupId === group.id,
    ).length;
    if (count < group.minSelections || count > group.maxSelections)
      invalid('Quantidade de modificadores inválida.');
  }

  const unitPriceInCents =
    product.priceInCents +
    (variant?.priceDeltaInCents ?? 0) +
    ingredients.reduce(
      (sum, entry) => sum + entry.priceInCents * (entry.quantity ?? 0),
      0,
    ) +
    modifiers.reduce((sum, entry) => sum + entry.priceDeltaInCents, 0);
  const total = unitPriceInCents * item.quantity;
  if (!Number.isSafeInteger(total) || total < 0 || total > 2147483647)
    invalid('Total do item inválido.');

  const allocations = item.allocations ?? [item.quantity];
  if (
    allocations.reduce((sum, quantity) => sum + quantity, 0) !== item.quantity
  ) {
    invalid('Quantidades do rateio não correspondem ao item.');
  }

  const count = item.participants.length;
  const shares = Array.from({ length: count }, () => 0);
  for (const quantity of allocations) {
    const subtotal = unitPriceInCents * quantity;
    const base = Math.floor(subtotal / count);
    const remainder = subtotal % count;
    for (let index = 0; index < count; index++) {
      shares[index] += base + (index < remainder ? 1 : 0);
    }
  }

  return {
    productId: product.id,
    productName: product.name,
    variantId: variant?.id,
    variantName: variant?.name,
    containerId: container?.id,
    containerName: container?.name,
    quantity: item.quantity,
    unitPriceInCents,
    notes: item.notes?.trim(),
    ingredients,
    modifiers,
    participants: item.participants.map((number, index) => ({
      number,
      amountInCents: shares[index],
    })),
  };
}

type PricedItem = ReturnType<typeof priceItem> & { requestedById: string };

export function groupPricedItems(items: PricedItem[]): PricedItem[] {
  const groups = new Map<string, PricedItem>();
  for (const item of items) {
    const key = JSON.stringify([
      item.productId,
      item.variantId,
      item.containerId,
      item.requestedById,
      item.notes || '',
      item.participants.map(({ number }) => number),
      item.ingredients
        .map(({ ingredientId, action, quantity }) =>
          JSON.stringify([ingredientId, action, quantity]),
        )
        .sort(),
      item.modifiers
        .map(({ groupId, optionId }) => JSON.stringify([groupId, optionId]))
        .sort(),
    ]);
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, item);
      continue;
    }
    const quantity = existing.quantity + item.quantity;
    if (
      quantity > 2147483647 ||
      quantity * existing.unitPriceInCents > 2147483647
    ) {
      invalid('Total do grupo de produtos inválido.');
    }
    existing.quantity = quantity;
    for (const [index, participant] of item.participants.entries()) {
      existing.participants[index].amountInCents += participant.amountInCents;
    }
  }
  return [...groups.values()];
}
