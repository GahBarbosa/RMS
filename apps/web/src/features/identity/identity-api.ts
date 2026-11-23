import { notifyApiError, notifyApiSuccess } from "@/features/feedback/api-feedback";
import { setPaletteUser } from "@/features/appearance/palette-store";
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export const roleNames = {
  MANAGER: "Gerente",
  STOCK: "Estoque",
  RECEPTION: "Portaria",
  CASHIER: "Caixa",
  WAITER: "Garçom",
  BAR: "Bar",
  KITCHEN: "Cozinha",
};

export type Role = keyof typeof roleNames;
export type Employee = { id: string; name: string; username: string; roles: Role[] };

export async function apiRequest<T>(path: string, method = "GET", body?: object): Promise<T> {
  try {
    const response = await fetch(`${apiUrl}/${path}`, {
      method, credentials: "include", cache: "no-store",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      const error: { message?: string | string[] } = await response.json().catch(() => ({}));
      throw new Error([error.message].flat().filter(Boolean).join(" ") || "Não foi possível concluir a operação.");
    }
    const result: T = response.status === 204 ? undefined as T : await response.json();
    if (!["GET", "HEAD"].includes(method.toUpperCase())) notifyApiSuccess(path, result);
    return result;
  } catch (cause) {
    notifyApiError(path, cause);
    throw cause;
  }
}

export async function identityRequest<T>(path: string, method = "GET", body?: object) {
  const response = await apiRequest<T>(`identity/${path}`, method, body);
  if ((path === "me" || path === "login") && response && typeof response === "object" && "id" in response && typeof response.id === "string") setPaletteUser(response.id);
  if (path === "logout") setPaletteUser(null);
  return response;
}
