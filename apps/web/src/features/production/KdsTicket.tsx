"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Clock3, CookingPot, X } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { productionSelection, productionState, type ProductionItem } from "./production-rules";
type Group = { id: string; table: string; createdAt: string; items: ProductionItem[] };
export function KdsTicket({ group, now, busy, perform, renderItem }: { group: Group; now: number; busy: boolean; perform: (suffix: string, method: string, body: object) => Promise<boolean>; renderItem: (item: ProductionItem) => ReactNode }) {
  const state = productionState(group.items);
  const minutes = Math.max(0, Math.floor((now - Date.parse(group.createdAt)) / 60000));
  const activeItems = group.items.filter((item) => !item.canceledAt);
  const ready = activeItems.filter((item) => item.status === "READY").length;
  const [selection, setSelection] = useState<{ items: ProductionItem[]; readyIds: string[] } | null>(null);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const pending = useRef(false);
  const stopHold = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  function edit() {
    if (busy || (state === "PENDING" || state === "CANCELED")) return;
    setError("");
    setSelection({ items: activeItems, readyIds: activeItems.filter((item) => item.status === "READY").map((item) => item.id) });
  }
  async function save(items: ProductionItem[], readyIds?: string[]) {
    if (busy || pending.current || !items.some((item) => !item.canceledAt)) return;
    pending.current = true;
    setError("");
    try {
      if (await perform(`/orders/${group.id}`, "PATCH", productionSelection(items, readyIds))) setSelection(null);
      else setError("Não foi possível salvar. Confira a mensagem e atualize o painel antes de tentar novamente.");
    } finally { pending.current = false; }
  }
  function advance() {
    if (held.current) { held.current = false; return; }
    if (!busy && !selection && state !== "READY" && state !== "CANCELED") void save(group.items);
  }
  const statusText = state === "CANCELED" ? "Cancelado" : state === "READY" ? "Pronto" : ready ? "Parcialmente pronto" : state === "PREPARING" ? "Preparando" : "Na fila";
  const StatusIcon = state === "CANCELED" ? X : state === "READY" ? Check : state === "PREPARING" ? CookingPot : Clock3;
  return <>
    <article className="kds-ticket" data-production-state={state} data-partial={ready > 0 && state !== "READY"}
      role={state === "CANCELED" ? undefined : "button"} tabIndex={state === "CANCELED" ? undefined : 0} aria-disabled={busy || state === "CANCELED" || undefined}
      aria-label={`Mesa ${group.table}, pedido ${group.id.slice(-6)}, ${statusText}${state === "CANCELED" ? "" : state === "PENDING" ? ". Toque para iniciar preparo" : state === "READY" ? ". Segure para ajustar itens prontos" : ". Toque para concluir ou segure para selecionar itens prontos"}`}
      onPointerDown={(event) => { if (event.button !== 0 || busy || state === "CANCELED") return; held.current = false; stopHold(); origin.current = { x: event.clientX, y: event.clientY }; if (state !== "PENDING") timer.current = setTimeout(() => { held.current = true; edit(); }, 600); }}
      onPointerMove={(event) => { if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 10) { stopHold(); held.current = true; } }}
      onPointerUp={stopHold} onPointerCancel={() => { stopHold(); held.current = true; }} onPointerLeave={stopHold}
      onContextMenu={(event) => { event.preventDefault(); stopHold(); held.current = true; edit(); }}
      onClick={advance}
      onKeyDown={(event) => { if (event.repeat) return; if (event.key === "F2" || (event.shiftKey && event.key === "Enter")) { event.preventDefault(); edit(); } else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); held.current = false; advance(); } }}>
      <header className="kds-ticket-heading"><div><span>MESA</span><h2>{group.table}</h2></div><div className="kds-ticket-time"><strong>{minutes} min</strong><time dateTime={group.createdAt}>{new Date(group.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</time></div></header>
      <div className="kds-ticket-meta"><span>Pedido {group.id.slice(-6).toUpperCase()}</span><span>{activeItems.length ? `${ready}/${activeItems.length} prontos` : "Todos os itens cancelados"}</span></div>
      <div className="kds-ticket-status"><StatusIcon size={16} /><span>{statusText}</span></div>
      <div className="kds-ticket-items">{group.items.map((item) => <div key={item.id}>{renderItem(item)}</div>)}</div>
    </article>
    <AlertDialog open={selection !== null} onOpenChange={(open) => { if (!open && !busy && !pending.current) setSelection(null); }}>
      <AlertDialogContent className="kds-partial-dialog">
        <AlertDialogHeader><AlertDialogTitle>Mesa {group.table} · preparo parcial</AlertDialogTitle><AlertDialogDescription>Marque os itens que já estão prontos. Os demais continuam em preparo.</AlertDialogDescription></AlertDialogHeader>
        <div className="kds-partial-list">{selection?.items.map((item) => <label key={item.id} className="kds-partial-option"><input type="checkbox" checked={selection.readyIds.includes(item.id)} disabled={busy} onChange={(event) => { const checked = event.target.checked; setSelection((current) => current ? { ...current, readyIds: checked ? [...current.readyIds, item.id] : current.readyIds.filter((id) => id !== item.id) } : null); }} /><span><strong>{item.quantity}× {item.name}</strong><small>Comanda {item.tab}{item.variant ? ` · ${item.variant}` : ""}{item.container ? ` · ${item.container}` : ""}</small>{item.ingredients.map((ingredient) => <small key={ingredient.action + ingredient.name}>{ingredient.action === "REMOVE" ? `Sem ${ingredient.name}` : `+ ${ingredient.quantity}× ${ingredient.name} por unidade`}</small>)}{item.modifiers.map((modifier) => <small key={modifier}>{modifier}</small>)}{item.notes && <small>{item.notes}</small>}</span></label>)}</div>
        {error && <p role="alert">{error}</p>}
        <AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel><Button disabled={busy} onClick={() => selection && void save(selection.items, selection.readyIds)}>{busy ? "Salvando…" : "Salvar seleção"}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
