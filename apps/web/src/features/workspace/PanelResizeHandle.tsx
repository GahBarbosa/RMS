"use client";
import { useRef } from "react";
import { constrainPanelSize } from "./workspace-geometry";
import type { PanelSize } from "./panel-sizes";
export function PanelResizeHandle({ id, title, axis, size, availableWidth, onPreview, onCommit }: {
  id: string; title: string; axis: 'width' | 'height'; size: PanelSize; availableWidth: number;
  onPreview: (size: PanelSize | null) => void; onCommit: (size: PanelSize) => void;
}) {
  const gesture = useRef<{ x: number; y: number; initial: PanelSize; next: PanelSize } | null>(null);
  return <div className={`workspace-size-handle workspace-size-${axis}`} role="separator" tabIndex={0} aria-orientation={axis === 'width' ? 'vertical' : 'horizontal'} aria-valuemin={axis === "width" ? Math.min(180, availableWidth) : 180} aria-valuemax={axis === "width" ? availableWidth : Number.MAX_SAFE_INTEGER} aria-valuetext={`${Math.round(size[axis])} pixels`} aria-valuenow={Math.round(size[axis])} aria-controls={`workspace-panel-${id}`} aria-label={`Redimensionar ${axis === 'width' ? 'largura' : 'altura'} de ${title}`} title="Arraste para redimensionar. Use as setas pelo teclado."
    onPointerDown={(event) => { if (event.button !== 0) return; event.preventDefault(); event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); gesture.current = { x: event.clientX, y: event.clientY, initial: size, next: size }; }}
    onPointerMove={(event) => { const current = gesture.current; if (!current) return; const delta = axis === 'width' ? event.clientX - current.x : event.clientY - current.y; current.next = constrainPanelSize({ ...current.initial, [axis]: current.initial[axis] + delta }, availableWidth); onPreview(current.next); }}
    onPointerUp={(event) => { if (!gesture.current) return; const next = gesture.current.next; gesture.current = null; onCommit(next); onPreview(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
    onPointerCancel={() => { gesture.current = null; onPreview(null); }}
    onLostPointerCapture={() => { if (gesture.current) { gesture.current = null; onPreview(null); } }}
    onKeyDown={(event) => { const negative = axis === 'width' ? 'ArrowLeft' : 'ArrowUp', positive = axis === 'width' ? 'ArrowRight' : 'ArrowDown'; if (event.key !== negative && event.key !== positive) return; event.preventDefault(); onCommit(constrainPanelSize({ ...size, [axis]: size[axis] + (event.key === negative ? -1 : 1) * (event.shiftKey ? 50 : 10) }, availableWidth)); }}><span /></div>;
}
