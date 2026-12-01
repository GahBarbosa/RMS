import assert from "node:assert/strict";
import test from "node:test";
import { proxyApiRequest } from "../identity/api-proxy.ts";

test("binding recebe caminho, busca, corpo e cookies e preserva resposta do login", async () => {
  const request = new Request("https://rms.example/api/identity/login?mode=demo", { method: "POST", headers: { cookie: "session=test", "content-type": "application/json" }, body: '{"id":"demo"}' });
  const transport: typeof fetch = async (input, init) => {
    assert.equal(String(input), "https://api.internal/identity/login?mode=demo");
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).get("cookie"), "session=test");
    assert.equal(new TextDecoder().decode(init?.body as ArrayBuffer), '{"id":"demo"}');
    return Response.json({ ok: true }, { status: 201, headers: { "set-cookie": "session=new; Path=/; HttpOnly; Secure; SameSite=Strict" } });
  };
  const response = await proxyApiRequest(request, "https://api.internal", transport);
  assert.equal(response.status, 201);
  assert.match(response.headers.get("set-cookie")!, /HttpOnly/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true });
});
test("preserva erros e resposta vazia sem permitir mudar o host pelo caminho", async () => {
  const transport: typeof fetch = async (input) => {
    assert.equal(new URL(String(input)).host, "api.internal");
    return new Response(null, { status: 204 });
  };
  assert.equal((await proxyApiRequest(new Request("https://rms.example/api//other.example/test"), "https://api.internal", transport)).status, 204);
  const response = await proxyApiRequest(new Request("https://rms.example/api/tables"), "https://api.internal", async () => Response.json({ message: "Sem acesso" }, { status: 403 }));
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { message: "Sem acesso" });
});
