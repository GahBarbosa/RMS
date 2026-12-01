const hopHeaders = ["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "host", "content-length"];

function forwardHeaders(source: Headers) {
  const headers = new Headers(source);
  for (const name of (headers.get("connection") ?? "").split(",")) {
    if (name.trim()) headers.delete(name.trim());
  }
  for (const name of hopHeaders) headers.delete(name);
  return headers;
}

export async function proxyApiRequest(request: Request, backend: string, transport: typeof fetch = fetch): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(backend);
  // Assign pathname instead of resolving a user-controlled //path against the binding.
  target.pathname = `${target.pathname.replace(/\/$/, "")}${incoming.pathname.replace(/^\/api(?=\/|$)/, "") || "/"}`;
  target.search = incoming.search;
  const upstream = await transport(target, {
    method: request.method,
    headers: forwardHeaders(request.headers),
    body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
    redirect: "manual",
    cache: "no-store",
    signal: request.signal,
  });
  const headers = forwardHeaders(upstream.headers);
  headers.delete("content-encoding");
  headers.delete("set-cookie");
  for (const cookie of upstream.headers.getSetCookie()) headers.append("set-cookie", cookie);
  headers.set("cache-control", "no-store");
  return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers });
}
