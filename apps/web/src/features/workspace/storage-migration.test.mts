import assert from "node:assert/strict";
import test from "node:test";
import { readWorkspaceStorage } from "./layout-storage.ts";
test("migra leitura da antiga área de clientes sem misturar layouts de outras áreas", () => {
  const values = new Map([["clientes:user:v1", '{"panels":["accounts"]}'], ["clientes:user:v1:preferences", '{"columns":2,"independent":true}'], ["caixa:user:v1", "caixa"]]);
  const storage = { getItem: (key: string) => values.get(key) ?? null };
  assert.equal(readWorkspaceStorage(storage, "gerente:user:v1", ["clientes:user:v1"]), values.get("clientes:user:v1"));
  assert.equal(readWorkspaceStorage(storage, "gerente:user:v1", ["clientes:user:v1"], ":preferences"), values.get("clientes:user:v1:preferences"));
  values.set("gerente:user:v1", '{"panels":[]}');
  assert.equal(readWorkspaceStorage(storage, "gerente:user:v1", ["clientes:user:v1"]), '{"panels":[]}');
  assert.equal(readWorkspaceStorage(storage, "portaria:user:v1"), null);
  assert.equal(values.get("caixa:user:v1"), "caixa");
});
