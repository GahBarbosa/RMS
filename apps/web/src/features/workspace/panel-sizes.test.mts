import assert from "node:assert/strict";
import test from "node:test";
import { rowHeight } from "./panel-sizes.ts";
test("a linha acomoda a funcionalidade maior e mantém espaço para o divisor", () => {
  assert.equal(rowHeight([{ width: 420, height: 340 }, { width: 520, height: 460 }]), 484);
  assert.equal(rowHeight([{ width: 260, height: 160 }]), 204);
});
