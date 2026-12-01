import type { PanelSize } from "./panel-sizes.ts";
import { normalizeFormat, type PanelFormat } from "./panel-formats.ts";
export type WorkspaceLayout = { panels: string[]; dimensions?: Record<string, PanelSize>; uniformSize?: PanelSize; formats?: Record<string, PanelFormat>; sizes: Record<string, Record<string, number>> };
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
    const dimensions: Record<string, PanelSize> = {};
    if ("dimensions" in data && data.dimensions && typeof data.dimensions === "object") {
      for (const [id, value] of Object.entries(data.dimensions)) {
        if (!allowed.includes(id) || !value || typeof value !== "object" || !("width" in value) || !("height" in value)) continue;
        if (typeof value.width === "number" && typeof value.height === "number" && Number.isSafeInteger(value.width) && Number.isSafeInteger(value.height) && value.width >= 1 && value.height >= 180) dimensions[id] = { width: value.width, height: value.height };
      }
    }
    const uniform = "uniformSize" in data ? data.uniformSize : null;
    const uniformSize = uniform && typeof uniform === "object" && "width" in uniform && "height" in uniform && typeof uniform.width === "number" && typeof uniform.height === "number" && Number.isSafeInteger(uniform.width) && Number.isSafeInteger(uniform.height) && uniform.width >= 1 && uniform.height >= 180 ? { width: uniform.width, height: uniform.height } : undefined;
    const formats = "formats" in data && data.formats && typeof data.formats === "object" ? Object.fromEntries(Object.entries(data.formats).filter(([id]) => allowed.includes(id)).map(([id, format]) => [id, normalizeFormat(format)])) : undefined;
    return { ...(uniformSize ? { uniformSize } : {}), ...(Object.keys(dimensions).length ? { dimensions } : {}), ...(formats ? { formats } : {}), panels, sizes: data.panels.some((id) => typeof id === "string" && aliases[id]) ? {} : sizes };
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

// Changing a preset replaces only that panel's manual dimensions.
export function applyPanelFormat(layout: WorkspaceLayout, id: string, format: PanelFormat): WorkspaceLayout {
  if (!layout.panels.includes(id)) return layout;
  const dimensions = Object.fromEntries(Object.entries(layout.dimensions ?? {}).filter(([key]) => key !== id));
  const sizes = Object.fromEntries(Object.entries(layout.sizes).filter(([key]) => !key.endsWith("width:" + id) && !key.endsWith("height:" + id)));
  return { ...layout, dimensions, sizes, formats: { ...layout.formats, [id]: normalizeFormat(format) } };
}
