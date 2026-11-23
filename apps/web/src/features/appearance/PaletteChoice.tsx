"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { isDark, isHex, palettes, parseColors, type PaletteColors } from "./palette";
import { readPalette, savePalette, serverPalette, subscribePalette } from "./palette-store";

const labels = ["Fundo", "Superfícies", "Destaques", "Texto"];
export function PaletteChoice() {
  const snapshot = useSyncExternalStore(subscribePalette, readPalette, serverPalette);
  const colors = parseColors(snapshot);
  return <details className="palette-settings">
    <summary>Paleta de cores</summary>
    <div className="palette-settings-content">
      {(["Escuras", "Claras"] as const).map((group) => <fieldset key={group}><legend>{group}</legend>
        {palettes.filter((palette) => palette.group === group).map((palette) => <button type="button" className="palette-preset" key={palette.id} aria-pressed={palette.colors.every((color, index) => color.toLowerCase() === colors[index].toLowerCase())} onClick={() => savePalette(palette.colors)}>
          <span>{palette.name}</span><span className="palette-swatches" aria-hidden="true">{palette.colors.map((color, index) => <i key={index} style={{ backgroundColor: color }} />)}</span>
        </button>)}
      </fieldset>)}
      <fieldset><legend>Personalizada</legend><p>Edite os quatro tons. As alterações são aplicadas na hora.</p>
        {colors.map((color, index) => <ColorField key={index + color} color={color} label={labels[index]} onChange={(value) => { const next = [...colors] as [string, string, string, string]; next[index] = value; savePalette(next); }} />)}
      </fieldset>
    </div>
  </details>;
}

function ColorField({ color, label, onChange }: { color: string; label: string; onChange: (color: string) => void }) {
  const [draft, setDraft] = useState(color);
  const [error, setError] = useState("");
  return <div className="palette-color-field"><span>{label}</span>
    <input type="color" aria-label={"Escolher cor de " + label} value={color} onChange={(event) => onChange(event.target.value)} />
    <input aria-label={"Hexadecimal de " + label} value={draft} maxLength={7} onChange={(event) => { setDraft(event.target.value); setError(""); }} onBlur={() => {
      if (isHex(draft)) onChange(draft.toUpperCase());
      else { setDraft(color); setError("Use # e seis dígitos hexadecimais."); }
    }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
    {error && <small role="alert">{error}</small>}
  </div>;
}

export function PaletteRoot() {
  const snapshot = useSyncExternalStore(subscribePalette, readPalette, serverPalette);
  useEffect(() => {
    const colors: PaletteColors = parseColors(snapshot);
    document.documentElement.style.colorScheme = isDark(colors) ? "dark" : "light";
    colors.forEach((color, index) => document.documentElement.style.setProperty("--palette-" + index, color));
  }, [snapshot]);
  return null;
}
