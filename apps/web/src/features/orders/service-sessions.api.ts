import { notifyApiError, notifyApiSuccess } from "../feedback/api-feedback.ts";
import type { CreateServiceSessionDto } from "./create-service-session.dto";
import type { Product, RestaurantTable } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

type CatalogRow = Omit<Product, "category" | "ingredients" | "modifierGroups" | "description"> & {
  category: { name: string };
  description: string | null;
  ingredients: {
    ingredientId: string;
    ingredient: { name: string };
    removable: boolean;
    addonInCents: number | null;
  }[];
  modifierGroups: {
    id: string;
    name: string;
    minSelections: number;
    maxSelections: number;
    options: { id: string; name: string; priceDeltaInCents: number }[];
  }[];
};

export type CreateServiceSessionResponse = {
  id: string;
  status: "OPEN";
  tableId: string;
  tabs: { id: string; number: string }[];
  createdAt: string;
};

export async function getCatalog(signal: AbortSignal): Promise<Product[]> {
  let status: number | undefined;
  try {
    const response = await fetch(`${API_URL}/catalog`, { signal, credentials: "include" });
    status = response.status;
    if (!response.ok) throw new Error("Não foi possível carregar o catálogo.");
    const rows: CatalogRow[] = await response.json();
    return rows.map(({ category, description, ingredients, modifierGroups, ...product }) => ({
      ...product, category: category.name, description: description ?? undefined,
      ingredients: ingredients.map(({ ingredient, ...entry }) => ({ ...entry, name: ingredient.name })),
      modifierGroups: modifierGroups.map((group) => ({
        ...group, required: group.minSelections > 0,
        options: group.options.map(({ id, name, priceDeltaInCents }) => ({ id, name, priceDelta: priceDeltaInCents })),
      })),
    }));
  } catch (cause) {
    if (!signal.aborted) notifyApiError("catalog", cause, { method: "GET", status });
    throw cause;
  }
}

export async function getTables(): Promise<RestaurantTable[]> {
  let status: number | undefined;
  try {
    const response = await fetch(`${API_URL}/tables`, { cache: "no-store", credentials: "include" });
    status = response.status;
    if (!response.ok) throw new Error("Não foi possível carregar as mesas.");
    return await response.json();
  } catch (cause) {
    notifyApiError("tables", cause, { method: "GET", status });
    throw cause;
  }
}

export async function createServiceSession(dto: CreateServiceSessionDto): Promise<CreateServiceSessionResponse> {
  let status: number | undefined;
  try {
    const response = await fetch(`${API_URL}/service-sessions`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dto),
    });

    status = response.status;
    if (!response.ok) {
      const body: { message?: string | string[] } | null = await response.json().catch(() => null);
      const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
      throw new Error(message || "Não foi possível criar o atendimento.");
    }
    const result: CreateServiceSessionResponse = await response.json();
    notifyApiSuccess("service-sessions", result);
    return result;
  } catch (cause) {
    notifyApiError("service-sessions", cause, { method: "POST", status });
    throw cause;
  }
}


export async function verifyOpenTab(number: string) {
  let status: number | undefined;
  try {
    const response = await fetch(`${API_URL}/open-tabs/${encodeURIComponent(number)}`, { cache: "no-store", credentials: "include" });
    status = response.status;
    if (response.status === 404) throw new Error("Comanda não está aberta na portaria.");
    if (!response.ok) throw new Error("Não foi possível consultar a comanda.");
  } catch (cause) {
    notifyApiError("open-tabs/" + number, cause, { method: "GET", status });
    throw cause;
  }
}

export type OpenTab = { number: string; customerName: string | null };
export async function getOpenTabs(signal: AbortSignal): Promise<OpenTab[]> {
  let status: number | undefined;
  try {
    const response = await fetch(API_URL + "/open-tabs", { signal, cache: "no-store", credentials: "include" });
    status = response.status;
    if (!response.ok) throw new Error("Não foi possível carregar as comandas abertas.");
    return await response.json();
  } catch (cause) {
    if (!signal.aborted) notifyApiError("open-tabs", cause, { method: "GET", status });
    throw cause;
  }
}
