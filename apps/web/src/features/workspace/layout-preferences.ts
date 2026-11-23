export type LayoutPreferences = { columns: number; independent: boolean };
export const defaultLayoutPreferences: LayoutPreferences = { columns: 3, independent: true };

export function parseLayoutPreferences(value: string | null): LayoutPreferences {
  try {
    const data: unknown = JSON.parse(value ?? "null");
    if (!data || typeof data !== "object") return defaultLayoutPreferences;
    return {
      columns: "columns" in data && typeof data.columns === "number" && Number.isInteger(data.columns) && data.columns >= 1 && data.columns <= 4 ? data.columns : 3,
      independent: "independent" in data && typeof data.independent === "boolean" ? data.independent : true,
    };
  } catch { return defaultLayoutPreferences; }
}
export function groupWorkspacePanels(panels: readonly string[], columns: number): string[][] {
  const count = Number.isInteger(columns) && columns >= 1 && columns <= 4 ? columns : 3;
  return Array.from({ length: Math.ceil(panels.length / count) }, (_, index) => panels.slice(index * count, (index + 1) * count));
}
