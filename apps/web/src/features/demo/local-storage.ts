import { DemoError, fail, type LocalState } from "./local-model.ts";
import { createLocalSeed } from "./local-seed.ts";
import { dispatchLocal } from "./local-api.ts";
export const demoStorageKey = "rms-browser-demo:v1";
const profileKey = "rms-demo-profile";
export function loadLocalState(
  storage: Pick<Storage, "getItem" | "setItem">,
): LocalState {
  const raw = storage.getItem(demoStorageKey);
  if (!raw) {
    const seed = createLocalSeed();
    storage.setItem(demoStorageKey, JSON.stringify(seed));
    return seed;
  }
  let value: LocalState;
  try {
    value = JSON.parse(raw) as LocalState;
  } catch {
    fail("Dados da demonstração corrompidos. Use Restaurar demonstração.");
  }
  const collections: (keyof LocalState)[] = [
    "employees",
    "categories",
    "products",
    "ingredients",
    "containers",
    "modifierGroups",
    "tables",
    "tabs",
    "sessions",
    "items",
    "receipts",
    "closings",
    "customers",
    "drawers",
    "shifts",
    "stock",
    "schedule",
  ];
  if (
    !value ||
    value.version !== 1 ||
    collections.some((key) => !Array.isArray(value[key])) ||
    typeof value.requests !== "object" ||
    !value.requests
  ) {
    fail("Dados da demonstração incompatíveis. Use Restaurar demonstração.");
  }
  return value;
}
export function localTransaction(
  storage: Pick<Storage, "getItem" | "setItem">,
  path: string,
  method = "GET",
  body?: object,
  profile?: string | null,
): unknown {
  const state = loadLocalState(storage),
    write = !["GET", "HEAD"].includes(method),
    request = body && "requestId" in body ? String(body.requestId) : null;
  if (profile !== undefined) state.employeeId = profile;
  const signature = JSON.stringify([state.employeeId, path, method, body]);
  if (request && state.requests[request]) {
    if (state.requests[request].signature !== signature)
      fail("Identificador de reenvio já usado em outra operação.");
    return state.requests[request].result;
  }
  const result = dispatchLocal(state, path, method, body);
  if (write) {
    state.revision++;
    if (request) state.requests[request] = { signature, result };
    try {
      storage.setItem(demoStorageKey, JSON.stringify(state));
    } catch {
      fail(
        "Não foi possível salvar no navegador. Verifique o espaço disponível e tente novamente.",
      );
    }
  }
  return result;
}
let pending: Promise<unknown> = Promise.resolve();
export async function localFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const method = init.method ?? "GET";
  const run = async () => {
    if (init.signal?.aborted)
      throw new DOMException("Operação cancelada.", "AbortError");
    try {
      const body = init.body
        ? (JSON.parse(String(init.body)) as object)
        : undefined;
      const result = localTransaction(
        localStorage,
        path,
        method,
        body,
        sessionStorage.getItem(profileKey),
      );
      if (path === "identity/demo-login" && body && "employeeId" in body)
        sessionStorage.setItem(profileKey, String(body.employeeId));
      if (path === "identity/logout") sessionStorage.removeItem(profileKey);
      if (!["GET", "HEAD"].includes(method))
        window.dispatchEvent(new Event("rms-demo-changed"));
      return Response.json(result ?? null);
    } catch (e) {
      if (e instanceof DemoError)
        return Response.json({ message: e.message }, { status: e.status });
      throw e;
    }
  };
  // A single document writes synchronously; Web Locks coordinates multiple tabs of this origin.
  if (typeof navigator !== "undefined" && navigator.locks)
    return navigator.locks.request(demoStorageKey, run);
  const next = pending.then(run, run);
  pending = next.catch(() => {});
  return next;
}
export function resetLocalDemo() {
  localStorage.removeItem(demoStorageKey);
  sessionStorage.removeItem(profileKey);
  for (const key of Object.keys(sessionStorage))
    if (key.startsWith("restaurant-order-draft:"))
      sessionStorage.removeItem(key);
  window.dispatchEvent(new Event("rms-demo-changed"));
}
