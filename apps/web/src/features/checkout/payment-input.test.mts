import assert from "node:assert/strict";
import test from "node:test";
import { centsFromInput } from "./payment-input.ts";
test("converte valores de pagamentos em centavos sem arredondamento", () => {
  assert.equal(centsFromInput("25,50"), 2550);
  assert.equal(centsFromInput("0.10"), 10);
  assert.equal(centsFromInput("12"), 1200);
  for (const invalid of ["", "-1", "1,999", "1e3", "abc", "12.34.56"]) assert.equal(centsFromInput(invalid), null);
});
