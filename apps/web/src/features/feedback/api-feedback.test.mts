import assert from "node:assert/strict";
import test from "node:test";
import { toast } from "sonner";
import { notifyApiError, notifyApiSuccess } from "./api-feedback.ts";

test("notifica sucesso e mantém apenas falhas importantes sem timeout", (context) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
  const success = context.mock.method(toast, "success", () => "success");
  const failure = context.mock.method(toast, "error", () => "error");
  try {
    notifyApiSuccess("checkout/131", { closed: false });
    assert.equal(success.mock.calls.length, 1);
    assert.match(String(success.mock.calls[0].arguments[0]), /continua aberta/);
    const successOptions = success.mock.calls[0].arguments[1];
    assert.ok(Number.isFinite(successOptions?.duration));
    assert.equal(successOptions?.closeButton, true);

    const error = new Error("Saldo mudou.");
    notifyApiError("checkout/131", error);
    notifyApiError("checkout/131", error);
    assert.equal(failure.mock.calls.length, 2);
    const first = failure.mock.calls[0].arguments[1];
    const repeated = failure.mock.calls[1].arguments[1];
    assert.equal(first?.duration, Infinity);
    assert.equal(first?.closeButton, true);
    assert.equal(first?.id, repeated?.id);
    notifyApiError("open-tabs/123", new Error("Comanda não encontrada"), { method: "GET", status: 404 });
    assert.equal(failure.mock.calls[2].arguments[1]?.duration, 3000);
    assert.equal(failure.mock.calls[2].arguments[1]?.closeButton, true);

  } finally {
    if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
