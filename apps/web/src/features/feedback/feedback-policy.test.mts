import assert from "node:assert/strict";
import test from "node:test";
import { apiSuccessMessage, apiErrorDuration, apiErrorImportance, importantErrorDuration, normalErrorDuration, successDuration } from "./feedback-policy.ts";

test("sucesso tem duração finita e falhas têm duração conforme importância", () => {
  assert.equal(Number.isFinite(successDuration), true);
  assert.ok(successDuration > 0);
  assert.equal(importantErrorDuration, Infinity);
  assert.equal(normalErrorDuration, 3000);
});
test("distingue pagamento parcial, fechamento, reativação e cancelamento", () => {
  assert.match(apiSuccessMessage("checkout/131", { closed: false }), /continua aberta/);
  assert.match(apiSuccessMessage("checkout/131", { closed: true }), /fechada/);
  assert.match(apiSuccessMessage("checkout/history/abc/reactivate", undefined), /reativada/);
  assert.match(apiSuccessMessage("checkout/131/items/abc/cancel", undefined), /cancelado/);
  assert.match(apiSuccessMessage("checkout/131/close-no-debt", undefined), /sem débito/);
});

test("consultas e login inválido somem após três segundos", () => {
  assert.equal(apiErrorDuration("open-tabs/123", { method: "GET", status: 404 }), 3000);
  assert.equal(apiErrorDuration("checkout/123", { method: "GET", status: 400 }), 3000);
  assert.equal(apiErrorDuration("identity/login", { method: "POST", status: 401 }), 3000);
});
test("alterações, envio de pedidos, sessão expirada e falhas do servidor permanecem", () => {
  for (const [path, context] of [
    ["checkout/123", { method: "POST", status: 409 }],
    ["service-sessions", { method: "POST" }],
    ["checkout/availability/products/burger", { method: "PATCH", status: 500 }],
    ["operations/kitchen", { method: "GET", status: 503 }],
    ["identity/me", { method: "GET", status: 401 }],
    ["draft", {}],
  ] as const) assert.equal(apiErrorDuration(path, context), Infinity);
});
test("permite classificação explícita sem inferir importância pelo texto da mensagem", () => {
  assert.equal(apiErrorImportance("checkout/123", { method: "POST", importance: "normal" }), "normal");
  assert.equal(apiErrorDuration("catalog", { importance: "important" }), Infinity);
});

test("notifica abertura, movimentação e fechamento de turno sem confundir com pagamento", () => {
  assert.match(apiSuccessMessage("cash-shifts", undefined), /Caixa aberto/);
  assert.match(apiSuccessMessage("cash-shifts/shift/movements", undefined), /Movimentação/);
  assert.match(apiSuccessMessage("cash-shifts/shift/close", undefined), /Turno.*fechado/);
});
