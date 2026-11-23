"use client";
import { useEffect, useSyncExternalStore } from "react";
import { apiRequest } from "@/features/identity/identity-api";
export type StockItem = { id: string; name: string; unit: string; quantity: number; minimum: number; movements: { id: string; delta: number; reason: string; createdAt: string; employee: { name: string } }[]; counts: { id: string; day: string; previousQuantity: number; countedQuantity: number; difference: number; notes: string; createdAt: string; employee: { name: string } }[] };
type Snapshot = { items: StockItem[] | undefined; loading: boolean; error: string };
const empty: Snapshot = { items: undefined, loading: false, error: "" };
let snapshot = empty;
let inFlight: Promise<void> | undefined;
const listeners = new Set<() => void>();
function update(next: Snapshot) { snapshot = next; listeners.forEach((listener) => listener()); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function refreshStock(): Promise<void> {
  if (inFlight) return inFlight;
  update({ ...snapshot, loading: true, error: "" });
  inFlight = apiRequest<StockItem[]>("operations/stock").then((items) => { update({ items, loading: false, error: "" }); }).catch((cause) => { update({ ...snapshot, loading: false, error: cause instanceof Error ? cause.message : "Falha ao carregar estoque." }); }).finally(() => { inFlight = undefined; });
  return inFlight;
}
export async function refreshStockAfterMutation() { if (inFlight) await inFlight; await refreshStock(); }
export function useStock() {
  const current = useSyncExternalStore(subscribe, () => snapshot, () => empty);
  useEffect(() => { void refreshStock(); }, []);
  return current;
}
export const stockDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
