export type PaletteColors = readonly [string, string, string, string];
export const defaultColors: PaletteColors = ["#F5F2E9", "#FFFCF4", "#C8BA9C", "#30271C"];
export const palettes: { id: string; name: string; group: "Claras" | "Escuras"; colors: PaletteColors }[] = [
  { id: "earth", name: "Terra", group: "Escuras", colors: ["#000000", "#1F150C", "#412D15", "#E1DCC9"] },
  { id: "graphite", name: "Grafite", group: "Escuras", colors: ["#0C0E12", "#191D24", "#39465C", "#E0E5ED"] },
  { id: "wine", name: "Vinho", group: "Escuras", colors: ["#110D10", "#24171E", "#622D43", "#EFE1E6"] },
  { id: "linen", name: "Linho · padrão", group: "Claras", colors: defaultColors },
  { id: "porcelain", name: "Porcelana", group: "Claras", colors: ["#F1F3F6", "#FFFFFF", "#BBC9DC", "#1E2A3B"] },
];
export const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
export function parseColors(value: string | null): PaletteColors {
  try {
    const colors: unknown = JSON.parse(value ?? "null");
    if (Array.isArray(colors) && colors.length === 4 && colors.every((color) => typeof color === "string" && isHex(color))) return colors as unknown as PaletteColors;
  } catch {}
  return defaultColors;
}
export function isDark(colors: PaletteColors) {
  const rgb = [1, 3, 5].map((index) => parseInt(colors[0].slice(index, index + 2), 16) / 255);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 < .5;
}
