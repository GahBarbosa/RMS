"use client";
import { useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProductionItem } from "./production-rules";
import "./waiter-queue.css";
export function WaiterQueue({ items, busy, renderItem, cancel }: { items: ProductionItem[]; busy: boolean; renderItem: (item: ProductionItem) => ReactNode; cancel: (item: ProductionItem, reason: string) => Promise<boolean> }) {
  const [selected, setSelected] = useState<ProductionItem | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const pending = useRef(false);
  const visible = items.filter((item) => !item.canceledAt && (item.status === "PENDING" || item.status === "PREPARING"));
  async function confirm() {
    if (!selected || busy || pending.current || reason.trim().length < 3) return;
    pending.current = true;
    setError("");
    try { if (await cancel(selected, reason.trim())) { setSelected(null); setReason(""); } else setError("Não foi possível cancelar. Confira a mensagem e atualize a fila."); }
    finally { pending.current = false; }
  }
  return <>
    <ol className="waiter-preparation-list" aria-label="Itens na fila e em preparo">{visible.map((item) => <li key={item.id}>
      <div>{renderItem(item)}</div>
      <div className="waiter-preparation-action">{item.status === "PENDING" ? <button type="button" disabled={busy} aria-label={`Cancelar ${item.name} da comanda ${item.tab}`} title="Cancelar item na fila" onClick={() => { setSelected(item); setReason(""); setError(""); }}><X size={18} strokeWidth={1.5} /><span>Cancelar</span></button> : <span>Preparo iniciado</span>}</div>
    </li>)}</ol>
    <AlertDialog open={selected !== null} onOpenChange={(open) => { if (!open && !busy && !pending.current) setSelected(null); }}>
      <AlertDialogContent className="waiter-queue-dialog"><AlertDialogHeader><AlertDialogTitle>Cancelar {selected?.name}?</AlertDialogTitle><AlertDialogDescription>O cancelamento afeta todas as {selected?.quantity} unidade(s) deste item, inclusive a divisão entre comandas. Só é permitido enquanto estiver na fila.</AlertDialogDescription></AlertDialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); void confirm(); }}>
          <label className="waiter-queue-reason">Motivo do cancelamento<Input value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={300} required disabled={busy} /></label>
          {error && <p role="alert">{error}</p>}
          <AlertDialogFooter><AlertDialogCancel type="button" disabled={busy}>Voltar</AlertDialogCancel><Button type="submit" disabled={busy || reason.trim().length < 3}>{busy ? "Cancelando…" : "Confirmar cancelamento"}</Button></AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
