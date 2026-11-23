import type { Product } from "./types";

export type ProductConfiguration = {
  quantity: number;
  selectedOptions: Record<string, string[]>;
  removedIngredients: string[];
  addons: Record<string, number>;
  variantId?: string;
  containerId?: string;
  notes: string;
};
export function createProductConfiguration(product?: Product): ProductConfiguration {
  return {
    quantity: 1,
    selectedOptions: Object.fromEntries((product?.modifierGroups ?? []).map((group) => [
      group.id, group.options.slice(0, Math.max(group.minSelections, group.required ? 1 : 0)).map((option) => option.id),
    ])),
    removedIngredients: [], addons: {}, notes: "",
  };
}
export function addonQuantity(current: number, delta: number) {
  return Math.min(999, Math.max(0, current + delta));
}
