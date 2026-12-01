import { proxyApiRequest } from "@/features/identity/api-proxy";

export const runtime = "nodejs";

async function handle(request: Request) {
  // Service bindings exist only inside runtime functions, never next.config/build.
  const backend = process.env.RMS_API_INTERNAL_URL ?? process.env.RMS_API_PROXY_URL
    ?? (process.env.VERCEL ? undefined : "http://localhost:3001");
  if (!backend) return Response.json({ message: "Serviço de API não configurado." }, { status: 503 });
  try {
    return await proxyApiRequest(request, backend);
  } catch {
    return Response.json({ message: "Não foi possível conectar à API. Tente novamente." }, { status: 502 });
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE, handle as HEAD, handle as OPTIONS };
