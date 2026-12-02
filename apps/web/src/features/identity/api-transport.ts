import { isBrowserDemo } from "../demo/demo-mode.ts";
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "/api";
export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  if (isBrowserDemo()) {
    const { localFetch } = await import("../demo/local-storage.ts");
    return localFetch(path, init);
  }
  return fetch(`${apiUrl}/${path}`, {
    credentials: "include",
    cache: "no-store",
    ...init,
  });
}
