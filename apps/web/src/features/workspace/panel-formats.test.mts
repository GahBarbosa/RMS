import assert from "node:assert/strict";
import test from "node:test";
import { normalizeFormat, dragFormat, placePanels } from "./panel-formats.ts";
import { addPanel, parseLayout } from "./layout-storage.ts";

test("cada janela começa em 1:1 e formatos respeitam os limites", () => {
  assert.deepEqual(normalizeFormat(undefined), { columns: 1, rows: 1 });
  assert.deepEqual(normalizeFormat({ columns: 8, rows: -2 }, 3), { columns: 3, rows: 1 });
  assert.deepEqual(normalizeFormat({ columns: 1.5, rows: "2" }), { columns: 1, rows: 1 });
});
test("arraste produz formatos horizontais, verticais e combinados", () => {
  const initial = { columns: 1, rows: 1 };
  assert.deepEqual(dragFormat(initial, 310, 0, 300, 336, 3), { columns: 2, rows: 1 });
  assert.deepEqual(dragFormat(initial, 0, 340, 300, 336, 3), { columns: 1, rows: 2 });
  assert.deepEqual(dragFormat(initial, 310, 340, 300, 336, 3), { columns: 2, rows: 2 });
});
test("encaixa painéis sem sobreposição e preserva ordem de leitura", () => {
  const placed = placePanels(["a", "b", "c", "d"], { a: { columns: 2, rows: 2 }, c: { columns: 2, rows: 1 } }, 3);
  const cells = new Set<string>();
  for (const panel of placed) {
    for (let y = 0; y < panel.rows; y++) for (let x = 0; x < panel.columns; x++) {
      const key = `${panel.row + y}:${panel.column + x}`;
      assert.ok(!cells.has(key)); cells.add(key);
      assert.ok(panel.column + x <= 3);
    }
  }
  assert.deepEqual(placed.map(({ id }) => id), ["a", "b", "c", "d"]);
  assert.ok(placed[2].row > placed[1].row);
});
test("salva formatos ao reordenar e adapta visualmente a menos colunas", () => {
  const layout = parseLayout(JSON.stringify({ panels: ["a", "b"], formats: { a: { columns: 3, rows: 2 }, unknown: { columns: 4, rows: 4 } } }), ["a", "b"]);
  const moved = addPanel(layout, "b", ["a", "b"], "a");
  assert.deepEqual(moved.panels, ["b", "a"]);
  assert.deepEqual(moved.formats, { a: { columns: 3, rows: 2 } });
  assert.equal(placePanels(moved.panels, moved.formats ?? {}, 1)[1].columns, 1);
  assert.equal(moved.formats?.a.columns, 3);
});

test("formato substitui medidas somente da janela escolhida e preserva as demais", async () => {
  const { applyPanelFormat } = await import('./layout-storage.ts');
  const { placeSizedPanels } = await import('./workspace-geometry.ts');
  const layout = parseLayout(JSON.stringify({ panels: ['a', 'b'], dimensions: { a: { width: 220, height: 240 }, b: { width: 250, height: 480 } }, uniformSize: { width: 300, height: 360 }, formats: { b: { columns: 1, rows: 2 } }, sizes: { 'independent:3:width:a': { a: 50 }, 'independent:3:height:a': { 'a-content': 50 }, 'independent:3:width:b': { b: 80 } } }), ['a', 'b']);
  for (const format of [{ columns: 2, rows: 1 }, { columns: 3, rows: 1 }, { columns: 2, rows: 2 }]) {
    const changed = applyPanelFormat(layout, 'a', format);
    assert.deepEqual(changed.panels, ['a', 'b']);
    assert.deepEqual(changed.dimensions, { b: { width: 250, height: 480 } });
    assert.deepEqual(changed.formats?.b, layout.formats?.b);
    assert.deepEqual(changed.uniformSize, layout.uniformSize);
    assert.equal(changed.sizes['independent:3:width:a'], undefined);
    assert.deepEqual(changed.sizes['independent:3:width:b'], { b: 80 });
    const placed = placeSizedPanels(changed.panels, { width: 1000, columns: 3, independent: true, formats: changed.formats ?? {}, dimensions: changed.dimensions ?? {}, defaults: { a: { width: 300, height: 400 } }, legacy: changed.sizes });
    assert.equal(placed[0].columns, format.columns);
    assert.equal(placed[0].height, 400 * format.rows + 16 * (format.rows - 1));
    assert.equal(placed[1].width, 250); assert.equal(placed[1].height, 480);
  }
  assert.equal(applyPanelFormat(layout, 'unknown', { columns: 3, rows: 1 }), layout);
});
