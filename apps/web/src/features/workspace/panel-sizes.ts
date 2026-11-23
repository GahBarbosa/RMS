export type PanelSize = { width: number; height: number };
export const fallbackPanelSize: PanelSize = { width: 440, height: 380 };

export function rowHeight(sizes: readonly PanelSize[]) {
  return Math.max(180, ...sizes.map(({ height }) => height)) + 24;
}
