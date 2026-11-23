export type PanelFormat = { columns: number; rows: number };
export const defaultPanelFormat: PanelFormat = { columns: 1, rows: 1 };
export function normalizeFormat(value: unknown, columns = 4): PanelFormat {
  if (!value || typeof value !== "object") return defaultPanelFormat;
  const read = (key: string, max: number) => key in value && typeof value[key as keyof typeof value] === "number" && Number.isInteger(value[key as keyof typeof value]) ? Math.max(1, Math.min(max, Number(value[key as keyof typeof value]))) : 1;
  return { columns: read("columns", columns), rows: read("rows", 4) };
}
export function dragFormat(initial: PanelFormat, dx: number, dy: number, width: number, height: number, columns: number): PanelFormat {
  return normalizeFormat({ columns: initial.columns + Math.round(dx / width), rows: initial.rows + Math.round(dy / height) }, columns);
}
// Place in reading order, reserving every cell of a spanning panel.
export function placePanels(ids: string[], formats: Record<string, PanelFormat>, columns: number) {
  const occupied = new Set<string>();
  let cursor = 0;
  return ids.map((id) => {
    const format = normalizeFormat(formats[id], columns);
    while (true) {
      const row = Math.floor(cursor / columns), column = cursor % columns;
      const cells = Array.from({ length: format.rows }, (_, y) => Array.from({ length: format.columns }, (_, x) => `${row + y}:${column + x}`)).flat();
      if (column + format.columns <= columns && cells.every((cell) => !occupied.has(cell))) {
        cells.forEach((cell) => occupied.add(cell));
        cursor++;
        return { id, row: row + 1, column: column + 1, ...format };
      }
      cursor++;
    }
  });
}
