import type { DraftItem } from "./types";

export function tabDigits(input: string) {
  return input.replace(/\D/g, "").slice(0, 6);
}

export function isTabNumber(input: string) {
  return /^\d{1,6}$/.test(input);
}

export function ingredientId(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function splitTotal(total: number, numbers: string[]) {
  const base = Math.floor(total / numbers.length);
  const remainder = total % numbers.length;
  return numbers.map((tabNumber, index) => ({
    tabNumber,
    amountInCents: base + (index < remainder ? 1 : 0),
  }));
}

function configurationKey(item: DraftItem) {
  return JSON.stringify([
    item.productId, item.variantId, item.containerId, item.requestedBy,
    item.participants.map(({ tabNumber }) => tabNumber),
    item.modifiers.map(({ groupId, optionId }) => JSON.stringify([groupId, optionId])).sort(),
    item.ingredients?.map(({ ingredientId, action, quantity }) =>
      JSON.stringify([ingredientId, action, quantity])).sort(),
    [...item.removedIngredients].sort(), item.notes.trim(), item.unitPriceInCents,
  ]);
}

export function appendItem(items: DraftItem[], item: DraftItem) {
  const key = configurationKey(item);
  const index = items.findIndex((existing) =>
    existing.status === "DRAFT" && existing.quantity + item.quantity <= 9999 &&
    configurationKey(existing) === key,
  );
  if (index < 0) return [...items, item];

  return items.map((existing, current) => {
    if (current !== index) return existing;
    return {
      ...existing,
      quantity: existing.quantity + item.quantity,
      ...(item.participants.length > 1 ? {
        allocations: [...(existing.allocations ?? [existing.quantity]), item.quantity],
      } : {}),
      participants: existing.participants.map((participant, i) => ({
        ...participant,
        amountInCents: participant.amountInCents + item.participants[i].amountInCents,
      })),
    };
  });
}
