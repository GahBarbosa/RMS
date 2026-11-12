
import type { OrderDraft } from "./types";

const STORAGE_PREFIX = "restaurant-order-draft:";

const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, OrderDraft | null>();

const getStorageKey = (id: string) => `${STORAGE_PREFIX}${id}`;

export function createDraft(): OrderDraft {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    status: "DRAFT",
    tabs: [],
    createdAt: now,
    updatedAt: now,
  };
}

function notify(id: string) {
  listeners.get(id)?.forEach((listener) => listener());
}

export function subscribeDraft(
  id: string,
  listener: () => void,
) {
  if (!listeners.has(id)) {
    listeners.set(id, new Set());
  }

  listeners.get(id)!.add(listener);

  return () => {
    listeners.get(id)?.delete(listener);
  };
}

export function getDraftSnapshot(id: string): OrderDraft | null {
  if (typeof window === "undefined") return null;

  if (cache.has(id)) {
    return cache.get(id) ?? null;
  }

  const stored = sessionStorage.getItem(getStorageKey(id));

  if (!stored) {
    cache.set(id, null);
    return null;
  }

  try {
    const draft = JSON.parse(stored) as OrderDraft;
    cache.set(id, draft);
    return draft;
  } catch {
    sessionStorage.removeItem(getStorageKey(id));
    cache.set(id, null);
    return null;
  }
}

export function saveDraft(draft: OrderDraft): void {
  if (typeof window === "undefined") return;

  const updatedDraft: OrderDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };

  cache.set(draft.id, updatedDraft);

  sessionStorage.setItem(
    getStorageKey(draft.id),
    JSON.stringify(updatedDraft),
  );

  notify(draft.id);
}
