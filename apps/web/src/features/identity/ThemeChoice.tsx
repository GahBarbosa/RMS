"use client";

// Route styles still use data-theme internally; appearance is chosen only through palettes.
import { useSyncExternalStore } from "react";
import { isDark, parseColors } from "@/features/appearance/palette";
import { readPalette, serverPalette, subscribePalette } from "@/features/appearance/palette-store";

export function useTheme() {
  const snapshot = useSyncExternalStore(subscribePalette, readPalette, serverPalette);
  return isDark(parseColors(snapshot)) ? "dark" as const : "light" as const;
}
