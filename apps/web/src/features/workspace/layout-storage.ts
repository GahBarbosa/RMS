import { normalizeFormat, type PanelFormat } from "./panel-formats.ts";
export type WorkspaceLayout = { panels: string[]; formats?: Record<string, PanelFormat>; sizes: Record<string, Record<string, number>> };
export const emptyLayout: WorkspaceLayout = { panels: [], sizes: {} };

export function parseLayout(value: string | null, allowed: readonly string[], aliases: Readonly<Record<string, string>> = {}): WorkspaceLayout {
  try {
    const data: unknown = JSON.parse(value ?? "null");
    if (!data || typeof data !== "object" || !("panels" in data) || !Array.isArray(data.panels)) return emptyLayout;
    const panels = [...new Set(data.panels.filter((id): id is string => typeof id === "string").map((id) => aliases[id] ?? id).filter((id) => allowed.includes(id)))];
    const sizes: WorkspaceLayout["sizes"] = {};
    if ("sizes" in data && data.sizes && typeof data.sizes === "object") {
      for (const [key, layout] of Object.entries(data.sizes)) {
        if (layout && typeof layout === "object" && Object.values(layout).every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100)) sizes[key] = layout;
      }
    }
    const formats = "formats" in data && data.formats && typeof data.formats === "object" ? Object.fromEntries(Object.entries(data.formats).filter(([id]) => allowed.includes(id)).map(([id, format]) => [id, normalizeFormat(format)])) : undefined;
    return { ...(formats ? { formats } : {}), panels, sizes: data.panels.some((id) => typeof id === "string" && aliases[id]) ? {} : sizes };
  } catch { return emptyLayout; }
}

export function addPanel(layout: WorkspaceLayout, id: string, allowed: readonly string[], before?: string): WorkspaceLayout {
  if (!allowed.includes(id) || before === id) return layout;
  const panels = layout.panels.filter((entry) => entry !== id);
  const index = before ? panels.indexOf(before) : -1;
  panels.splice(index < 0 ? panels.length : index, 0, id);
  return { ...layout, panels };
}

// Fall back to older route keys until the user saves a layout under the new key.
export function readWorkspaceStorage(storage: Pick<Storage, "getItem">, key: string, legacyKeys: readonly string[] = [], suffix = "") {
  for (const candidate of [key, ...legacyKeys]) {
    const value = storage.getItem(candidate + suffix);
    if (value !== null) return value;
  }
  return null;
}
