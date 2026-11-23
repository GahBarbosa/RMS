import assert from "node:assert/strict";
import test from "node:test";
import { appendItem, isTabNumber, splitTotal, tabDigits } from "./order-rules.ts";
import type { DraftItem } from "./types.ts";

test("aplica os mesmos limites a texto digitado e dígitos do teclado virtual", () => {
  assert.equal(tabDigits("a12 34-567"), "123456");
  assert.equal(["1", "2", "3"].reduce((value, key) => tabDigits(value + key), ""), "123");
  assert.equal(isTabNumber("1234567"), false);
});

const item: DraftItem = {
  id: "1", productId: "burger-01", productName: "Hambúrguer", requestedBy: "11",
  participants: splitTotal(101, ["11", "12"]), quantity: 1, unitPriceInCents: 101,
  modifiers: [], removedIngredients: [], notes: "", status: "DRAFT",
  ingredients: [{ ingredientId: "cheese", name: "Queijo", action: "ADD", quantity: 2 }],
};

test("agrupa configurações iguais e preserva o centavo restante de cada lançamento", () => {
  const result = appendItem([item], { ...item, id: "2" });
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 2);
  assert.deepEqual(result[0].allocations, [1, 1]);
  assert.deepEqual(result[0].participants.map(({ amountInCents }) => amountInCents), [102, 100]);
});

test("separa quantidades de adicional e participantes diferentes", () => {
  const changed = { ...item, ingredients: [{ ...item.ingredients![0], quantity: 1 }] };
  assert.equal(appendItem([item], changed).length, 2);
  assert.equal(appendItem([item], { ...item, participants: splitTotal(101, ["11", "13"]) }).length, 2);
});

test("mantém a comanda e a mesa no rascunho quando o envio falha e confirma após reenvio", async () => {
  const { confirmDraft } = await import("./confirm-draft.ts");
  const draft = {
    id: "1", status: "DRAFT" as const, createdAt: "", updatedAt: "",
    tabs: [{ number: "11", items: [item] }, { number: "12", items: [] }],
  };
  const writes: import("./types.ts").OrderDraft[] = [];
  const save = (snapshot: import("./types.ts").OrderDraft) => { writes.push(snapshot); };

  await assert.rejects(confirmDraft(draft, "table-01", save, async () => {
    throw new Error("API indisponível");
  }));
  assert.deepEqual(writes, [{ ...draft, selectedTableId: "table-01" }]);

  await confirmDraft(writes[0], "table-01", save, async (dto) => {
    assert.equal(dto.requestId, draft.id);
    assert.deepEqual(dto.tabs[0].items[0].ingredients, [{ ingredientId: "cheese", action: "ADD", quantity: 2 }]);
    return { id: "server-id", status: "OPEN", tableId: dto.tableId, tabs: [], createdAt: "" };
  });
  assert.equal(writes.at(-1)?.status, "CONFIRMED");
  assert.equal(writes.at(-1)?.tabs[0].items[0].status, "CONFIRMED");
});
