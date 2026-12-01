"use client";

import { useEffect, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Scaling } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dragFormat, type PanelFormat } from "./panel-formats";

export function PanelFormatControl({ title, format, columns, onPreview, onCommit }: {
  title: string; format: PanelFormat; columns: number;
  onPreview: (format: PanelFormat | null) => void; onCommit: (format: PanelFormat) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const gesture = useRef<{ x: number; y: number; width: number; initial: PanelFormat; next: PanelFormat; active: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  function clearTimer() { if (timer.current) clearTimeout(timer.current); timer.current = null; }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return <Popover.Root open={open} onOpenChange={setOpen}><div className="workspace-format-control" onDragStart={(event) => event.preventDefault()} onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); onPreview(null); } }}>
    <Popover.Trigger render={<Button variant="ghost" size="icon" className="workspace-format-trigger" />} aria-label={`Formato de ${title}`} aria-expanded={open} title={`Formato ${format.columns}:${format.rows}: clique para escolher ou segure e arraste`} style={{ touchAction: "none" }}
      onClick={(event) => { if (held.current) event.preventDefault(); held.current = false; }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const grid = event.currentTarget.closest(".workspace-grid") as HTMLElement | null;
        gesture.current = { x: event.clientX, y: event.clientY, width: ((grid?.clientWidth ?? 900) + 16) / columns, initial: format, next: format, active: false };
        held.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        timer.current = setTimeout(() => { if (gesture.current) { gesture.current.active = true; held.current = true; setEditing(true); setOpen(false); onPreview(format); } }, 400);
      }}
      onPointerMove={(event) => {
        const current = gesture.current;
        if (!current) return;
        if (!current.active) { if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > 8) clearTimer(); return; }
        current.next = dragFormat(current.initial, event.clientX - current.x, event.clientY - current.y, current.width, 336, columns);
        onPreview(current.next);
      }}
      onPointerUp={() => { clearTimer(); if (gesture.current?.active) onCommit(gesture.current.next); gesture.current = null; setEditing(false); onPreview(null); }}
      onPointerCancel={() => { clearTimer(); gesture.current = null; setEditing(false); onPreview(null); }}
    ><Scaling /><span aria-hidden="true">{format.columns}:{format.rows}</span></Popover.Trigger>
    {editing && <span role="status" className="workspace-format-preview">{format.columns}:{format.rows}</span>}
    {open && <Popover.Portal><Popover.Positioner side="bottom" align="end" sideOffset={6} style={{ zIndex: 80 }}><Popover.Popup className="workspace-format-menu" role="group" aria-label="Colunas e linhas" style={{ gridTemplateColumns: `repeat(4, 1fr)` }}>
      {Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, column) => <button type="button" key={`${column}:${row}`} disabled={column + 1 > columns} title={column + 1 > columns ? `Configure pelo menos ${column + 1} colunas na área de trabalho` : `${column + 1} colunas e ${row + 1} linhas`} aria-pressed={format.columns === column + 1 && format.rows === row + 1} onClick={() => { onCommit({ columns: column + 1, rows: row + 1 }); setOpen(false); }}>{column + 1}:{row + 1}</button>))}
    </Popover.Popup></Popover.Positioner></Popover.Portal>}
  </div></Popover.Root>;
}
