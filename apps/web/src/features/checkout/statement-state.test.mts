import assert from "node:assert/strict";
import test from "node:test";
import { afterPartialPayment, normalizeStatement, type Statement } from "./statement-state.ts";
const legacy = {
  number: "131", openedAt: "2026-11-18T12:00:00Z", amountInCents: 10000,
  items: [{ id: "item", productName: "Produto", quantity: 1, amountInCents: 10000 }],
};

test("pagamento parcial com extrato antigo sem payments não quebra a renderização", () => {
  const current = afterPartialPayment(legacy, { remainingInCents: 6000 });
  assert.equal(current.paidInCents, 4000);
  assert.equal(current.remainingInCents, 6000);
  assert.deepEqual(current.payments.map((payment) => payment.method), []);
  assert.deepEqual(current.items, legacy.items);
});
test("aplica de uma vez os pagamentos e o saldo confirmados pela API", () => {
  const confirmed: Statement = { ...legacy, paidInCents: 4000, remainingInCents: 6000, payments: [{ method: "PIX", amountInCents: 4000, createdAt: legacy.openedAt }] };
  const current = afterPartialPayment(legacy, { remainingInCents: 6000, statement: confirmed });
  assert.deepEqual(current, confirmed);
  assert.equal(current.payments[0].amountInCents, 4000);
});
test("normaliza carregamento e atualização sem inventar pagamentos", () => {
  assert.equal(normalizeStatement(legacy).remainingInCents, 10000);
  assert.deepEqual(normalizeStatement({ ...legacy, paidInCents: 2000 }).payments, []);
  assert.equal(normalizeStatement({ ...legacy, paidInCents: 2000 }).remainingInCents, 8000);
});
