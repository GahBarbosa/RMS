import assert from "node:assert/strict";
import test from "node:test";
import { readApiResponse } from "../identity/response-body.ts";

test("mesa sem atendimento com resposta 200 vazia é ausência de atendimento", async () => {
  assert.equal(await readApiResponse(new Response("", { status: 200 })), null);
  assert.equal(await readApiResponse(new Response("null")), null);
});
test("preserva atendimento existente e respostas sem conteúdo", async () => {
  const attendance = { id: "session", tabs: [{ number: "01" }] };
  assert.deepEqual(await readApiResponse(Response.json(attendance)), attendance);
  assert.equal(await readApiResponse(new Response(null, { status: 204 })), undefined);
});
test("não oculta resposta JSON inválida", async () => {
  await assert.rejects(readApiResponse(new Response("<html>erro</html>")), SyntaxError);
});
