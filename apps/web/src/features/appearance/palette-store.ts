import { defaultColors, parseColors, type PaletteColors } from "./palette";

const event = "rms-palette-change";
const defaultSnapshot = JSON.stringify(defaultColors);
let fallback = defaultSnapshot;
let memoryOnly = false;
function key() { return "rms-palette:" + (localStorage.getItem("rms-palette-user") ?? "guest"); }
export function setPaletteUser(id: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (id) localStorage.setItem("rms-palette-user", id);
    else localStorage.removeItem("rms-palette-user");
  } catch {}
  window.dispatchEvent(new Event(event));
}
export function readPalette() {
  if (memoryOnly) return fallback;
  try { return localStorage.getItem(key()) ?? defaultSnapshot; } catch { return fallback; }
}
export const serverPalette = () => defaultSnapshot;
export function savePalette(colors: PaletteColors) {
  fallback = JSON.stringify(parseColors(JSON.stringify(colors)));
  try { localStorage.setItem(key(), fallback); memoryOnly = false; } catch { memoryOnly = true; }
  window.dispatchEvent(new Event(event));
}
export function subscribePalette(callback: () => void) {
  window.addEventListener(event, callback); window.addEventListener("storage", callback);
  return () => { window.removeEventListener(event, callback); window.removeEventListener("storage", callback); };
}
