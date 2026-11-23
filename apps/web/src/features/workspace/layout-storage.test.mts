import assert from "node:assert/strict";
import test from "node:test";
import { addPanel, emptyLayout, parseLayout } from "./layout-storage.ts";
const allowed = ["lookup", "products", "count"];

test("área de trabalho começa vazia e recupera armazenamento inválido", () => {
  assert.deepEqual(parseLayout(null, allowed), emptyLayout);
  assert.deepEqual(parseLayout("inválido", allowed), emptyLayout);
  assert.deepEqual(parseLayout('{"panels":"lookup"}', allowed), emptyLayout);
});

test("restaura apenas ações permitidas, sem duplicatas", () => {
  const restored = parseLayout(JSON.stringify({ panels: ["lookup", "lookup", "admin", "products"], sizes: { row: { lookup: 55, products: 45 }, invalid: { lookup: -5 } } }), allowed);
  assert.deepEqual(restored.panels, ["lookup", "products"]);
  assert.deepEqual(restored.sizes, { row: { lookup: 55, products: 45 } });
});

test("fixa, reorganiza e não duplica painéis", () => {
  let layout = addPanel(emptyLayout, "lookup", allowed);
  layout = addPanel(layout, "products", allowed);
  assert.deepEqual(addPanel(layout, "products", allowed).panels, ["lookup", "products"]);
  assert.deepEqual(addPanel(layout, "products", allowed, "lookup").panels, ["products", "lookup"]);
  assert.deepEqual(addPanel(layout, "lookup", allowed, "lookup"), layout);
  assert.deepEqual(addPanel(layout, "admin", allowed), layout);
});

test("persiste a ordem e as dimensões sem conteúdo financeiro", () => {
  const layout = { panels: ["products"], sizes: { rows: { "row-0": 80, "workspace-space": 20 } } };
  assert.deepEqual(parseLayout(JSON.stringify(layout), allowed), layout);
});

test("unifica os painéis antigos do caixa e preserva a ordem das outras ferramentas", () => {
  for (const panels of [["tabs", "products"], ["lookup", "products", "tabs"]]) {
    const restored = parseLayout(JSON.stringify({ panels, sizes: { rows: { "row-0": 100 } } }), allowed, { tabs: "lookup" });
    assert.deepEqual(restored.panels, ["lookup", "products"]);
    assert.deepEqual(restored.sizes, {});
  }
});

test("mantém espaços vazios colapsados e alturas independentes no layout salvo", () => {
  const layout = { panels: ["lookup", "products"], sizes: {
    "lookup|products": { lookup: 45, products: 55, "row-space-0": 0 },
    "panel-height:lookup": { "lookup-content": 80, "lookup-space": 20 },
  } };
  assert.deepEqual(parseLayout(JSON.stringify(layout), allowed), layout);
});

test("reordenar e adicionar janelas preserva dimensões e formatos", () => {
  const layout = { panels: ["lookup", "products"], formats: { lookup: { columns: 2, rows: 1 } }, sizes: { "independent:3:width:lookup": { lookup: 75, "lookup-width-space": 25 }, "independent:3:height:products": { "products-content": 90, "products-space": 10 } } };
  const reordered = addPanel(layout, "products", allowed, "lookup");
  assert.deepEqual(reordered.panels, ["products", "lookup"]);
  assert.deepEqual(reordered.sizes, layout.sizes);
  assert.deepEqual(reordered.formats, layout.formats);
  assert.deepEqual(addPanel(reordered, "count", allowed).sizes, layout.sizes);
  assert.deepEqual(parseLayout(JSON.stringify(reordered), allowed), reordered);
});

test("remover uma janela preserva seu formato para quando ela for fixada novamente", () => {
  const restored = parseLayout(JSON.stringify({ panels: ["products"], formats: { lookup: { columns: 2, rows: 2 } }, sizes: {} }), allowed);
  assert.deepEqual(addPanel(restored, "lookup", allowed).formats?.lookup, { columns: 2, rows: 2 });
});
