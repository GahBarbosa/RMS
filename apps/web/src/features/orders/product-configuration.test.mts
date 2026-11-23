import assert from "node:assert/strict";
import test from "node:test";
import { addonQuantity, createProductConfiguration } from "./product-configuration.ts";
import type { Product } from "./types.ts";
const product: Product = {
  id: "burger", name: "Hambúrguer", image: "", category: "Lanches", priceInCents: 1000,
  variants: [], containers: [], ingredients: [],
  modifierGroups: [
    { id: "point", name: "Ponto", required: true, minSelections: 1, maxSelections: 1, options: [{ id: "medium", name: "Ao ponto", priceDelta: 0 }, { id: "rare", name: "Mal passado", priceDelta: 0 }] },
    { id: "sides", name: "Acompanhamentos", required: true, minSelections: 2, maxSelections: 2, options: [{ id: "a", name: "A", priceDelta: 0 }, { id: "b", name: "B", priceDelta: 0 }] },
    { id: "optional", name: "Opcional", required: false, minSelections: 0, maxSelections: 1, options: [{ id: "extra", name: "Extra", priceDelta: 100 }] },
  ],
};
test("pré-seleciona opções suficientes nos grupos obrigatórios e preserva opcionais vazios", () => {
  const configuration = createProductConfiguration(product);
  assert.deepEqual(configuration.selectedOptions, { point: ["medium"], sides: ["a", "b"], optional: [] });
  assert.deepEqual(configuration.addons, {});
  assert.equal(configuration.quantity, 1);
});
test("cada produto recebe configuração independente", () => {
  const first = createProductConfiguration(product);
  first.selectedOptions.point.push("rare");
  first.addons.cheese = 2;
  assert.deepEqual(createProductConfiguration(product).selectedOptions.point, ["medium"]);
  assert.deepEqual(createProductConfiguration(product).addons, {});
});
test("adicionais sobem e descem por porção sem ultrapassar os limites", () => {
  assert.equal(addonQuantity(0, -1), 0);
  assert.equal(addonQuantity(0, 1), 1);
  assert.equal(addonQuantity(2, -1), 1);
  assert.equal(addonQuantity(999, 1), 999);
});
