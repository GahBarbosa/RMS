import { placePanels, normalizeFormat, type PanelFormat } from './panel-formats.ts';
import { fallbackPanelSize, type PanelSize } from './panel-sizes.ts';
export const workspaceGap = 16;
export const workspaceTrack = 8;
export function constrainPanelSize(size: PanelSize, availableWidth: number): PanelSize {
  const width = Math.max(1, availableWidth);
  return { width: Math.round(Math.max(Math.min(180, width), Math.min(width, size.width))), height: Math.round(Math.max(180, size.height)) };
}
export function placeSizedPanels(ids: readonly string[], options: {
  uniformSize?: PanelSize; width: number; columns: number; independent: boolean; formats: Record<string, PanelFormat>;
  dimensions: Record<string, PanelSize>; defaults: Record<string, PanelSize>; legacy: Record<string, Record<string, number>>;
}) {
  const count = Math.max(1, Math.min(4, options.columns));
  const columnWidth = Math.max(1, (options.width - workspaceGap * (count - 1)) / count);
  const uniformHeight = Math.max(fallbackPanelSize.height, ...ids.map((id) => options.defaults[id]?.height ?? fallbackPanelSize.height));
  const measured = ids.map((id) => {
    const format = normalizeFormat(options.formats[id], count);
    const initial = options.defaults[id] ?? fallbackPanelSize;
    const prefix = `independent:${count}:`;
    const oldWidth = options.legacy[prefix + 'width:' + id]?.[id];
    const oldHeight = options.legacy[prefix + 'height:' + id]?.[id + '-content'];
    const legacySize = {
      width: (columnWidth * format.columns + workspaceGap * (format.columns - 1)) * (oldWidth === undefined ? 1 : oldWidth / 100),
      height: oldHeight === undefined ? initial.height * format.rows + workspaceGap * (format.rows - 1) : (320 * format.rows + workspaceGap * (format.rows - 1)) * oldHeight / 100,
    };
    const size = constrainPanelSize(options.independent ? options.dimensions[id] ?? legacySize : options.uniformSize ?? { width: columnWidth, height: uniformHeight }, options.width);
    const columns = Math.max(1, Math.min(count, Math.ceil((size.width + workspaceGap - 1) / (columnWidth + workspaceGap))));
    return { id, columns, logicalRows: options.independent ? format.rows : 1, ...size };
  });
  const logical = placePanels([...ids], Object.fromEntries(measured.map((panel) => [panel.id, { columns: panel.columns, rows: panel.logicalRows }])), count);
  const rowCount = Math.max(0, ...logical.map((panel) => panel.row + panel.rows - 1));
  const heights = Array.from({ length: rowCount }, () => 0);
  const gap = Math.ceil(workspaceGap / workspaceTrack);
  // A row boundary is shared across all columns, even when a panel is shorter.
  // Large manual heights remain supported; they enlarge that row, not its columns.
  logical.forEach((panel, index) => {
    if (panel.rows === 1) heights[panel.row - 1] = Math.max(heights[panel.row - 1], Math.ceil(measured[index].height / workspaceTrack));
  });
  logical.forEach((panel, index) => {
    if (panel.rows === 1) return;
    const start = panel.row - 1;
    const existing = heights.slice(start, start + panel.rows).reduce((sum, height) => sum + height, 0);
    const extra = Math.max(0, Math.ceil(measured[index].height / workspaceTrack) - gap * (panel.rows - 1) - existing);
    for (let offset = 0; offset < panel.rows; offset++) heights[start + offset] += Math.floor(extra / panel.rows) + (offset < extra % panel.rows ? 1 : 0);
  });
  const tops: number[] = [];
  let cursor = 0;
  for (const height of heights) { tops.push(cursor); cursor += height + gap; }
  return logical.map((panel, index) => ({
    id: panel.id, column: panel.column, columns: panel.columns,
    row: tops[panel.row - 1] + 1,
    rows: heights.slice(panel.row - 1, panel.row - 1 + panel.rows).reduce((sum, height) => sum + height, 0) + gap * (panel.rows - 1),
    width: measured[index].width, height: measured[index].height,
  }));
}
