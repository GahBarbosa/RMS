import assert from "node:assert/strict";
import test from "node:test";
import { defaultLayoutPreferences, groupWorkspacePanels, parseLayoutPreferences } from "./layout-preferences.ts";

test("mantém três janelas independentes como padrão e valida preferências inválidas", () => {
  assert.deepEqual(parseLayoutPreferences(null), defaultLayoutPreferences);
  assert.deepEqual(parseLayoutPreferences("invalid"), defaultLayoutPreferences);
  assert.deepEqual(parseLayoutPreferences('{"columns":99,"independent":"no"}'), defaultLayoutPreferences);
});
test("salva a escolha do usuário e agrupa por uma a quatro janelas", () => {
  const panels = ["a", "b", "c", "d", "e"];
  for (const columns of [1, 2, 3, 4]) {
    const settings = { columns, independent: false };
    assert.deepEqual(parseLayoutPreferences(JSON.stringify(settings)), settings);
    const rows = groupWorkspacePanels(panels, columns);
    assert.deepEqual(rows.flat(), panels);
    assert.ok(rows.every((row) => row.length <= columns));
  }
});
