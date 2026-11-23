import assert from "node:assert/strict";
import test from "node:test";
import { apiSuccessMessage, errorDuration, successDuration } from "./feedback-policy.ts";

test("sucesso tem duração finita e erro fica até ser dispensado", () => {
  assert.equal(Number.isFinite(successDuration), true);
  assert.ok(successDuration > 0);
  assert.equal(errorDuration, Infinity);
});
test("distingue pagamento parcial, fechamento, reativação e cancelamento", () => {
  assert.match(apiSuccessMessage("checkout/131", { closed: false }), /continua aberta/);
  assert.match(apiSuccessMessage("checkout/131", { closed: true }), /fechada/);
  assert.match(apiSuccessMessage("checkout/history/abc/reactivate", undefined), /reativada/);
  assert.match(apiSuccessMessage("checkout/131/items/abc/cancel", undefined), /cancelado/);
  assert.match(apiSuccessMessage("checkout/131/close-no-debt", undefined), /sem débito/);
});
