import { readApiResponse } from "./response-body";
import { notifyApiError, notifyApiSuccess } from "@/features/feedback/api-feedback";
import { setPaletteUser } from "@/features/appearance/palette-store";
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "/api";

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
  let status: number | undefined;
  try {
    const response = await fetch(`${apiUrl}/${path}`, {
      method, credentials: "include", cache: "no-store",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    status = response.status;
    if (!response.ok) {
      const error: { message?: string | string[] } = await response.json().catch(() => ({}));
      throw new Error([error.message].flat().filter(Boolean).join(" ") || "Não foi possível concluir a operação.");
    }
    const result = await readApiResponse<T>(response);
    if (!["GET", "HEAD"].includes(method.toUpperCase())) {
      notifyApiSuccess(path, result);
      if (typeof window !== "undefined" && (path.startsWith("cash-shifts") || path.startsWith("cash-drawers") || path.startsWith("checkout/") || path.startsWith("customers/debts/"))) window.dispatchEvent(new Event("rms-cash-shift-changed"));
    }
    return result;
  } catch (cause) {
    notifyApiError(path, cause, { method, status });
    throw cause;
  }
}

export async function identityRequest<T>(path: string, method = "GET", body?: object) {
  const response = await apiRequest<T>(`identity/${path}`, method, body);
  if ((path === "me" || path === "login") && response && typeof response === "object" && "id" in response && typeof response.id === "string") setPaletteUser(response.id);
  if (path === "logout") setPaletteUser(null);
  return response;
}
