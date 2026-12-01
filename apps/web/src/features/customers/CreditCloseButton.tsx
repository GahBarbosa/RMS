"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { apiRequest } from "@/features/identity/identity-api";
import type { Statement } from "@/features/checkout/statement-state";
const errorMessage = (cause: unknown) => cause instanceof Error ? cause.message : "Não foi possível encerrar a comanda.";

export function CreditCloseButton({ statement, onClosed, disabled = false, onBusyChange }: { statement: Statement; onClosed: () => void; disabled?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const pending = useRef(false), attempt = useRef<{ key: string; id: string } | null>(null);
  if (!statement.customerId || statement.remainingInCents <= 0) return null;
  const value = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(statement.remainingInCents / 100);
  return <>
    <Button type="button" variant="ghost" className="checkout-text-action" disabled={disabled || busy} onClick={() => { setError(""); setOpen(true); }}>Encerrar com saldo devedor</Button>
    <AlertDialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Encerrar comanda {statement.number} com saldo devedor?</AlertDialogTitle><AlertDialogDescription>O saldo de {value} ficará pendente na conta de {statement.customerName}. Os pagamentos já registrados serão preservados. A comanda será encerrada e deixará de ocupar a mesa.</AlertDialogDescription></AlertDialogHeader>
        {error && <p role="alert">{error}</p>}
        <AlertDialogFooter><AlertDialogCancel variant="ghost" disabled={busy}>Voltar</AlertDialogCancel><Button disabled={busy} onClick={async () => {
          if (pending.current) return;
          pending.current = true; setBusy(true); onBusyChange?.(true); setError("");
          const key = `${statement.number}:${statement.openedAt}:${statement.remainingInCents}`;
          if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
          try {
            await apiRequest(`checkout/${statement.number}/close-credit`, "POST", { requestId: attempt.current.id, openedAt: statement.openedAt, expectedBalanceInCents: statement.remainingInCents });
            window.dispatchEvent(new Event("rms-tabs-closed")); window.dispatchEvent(new Event("rms-reception-changed")); setOpen(false); onClosed();
          } catch (cause) { setError(errorMessage(cause)); }
          finally { pending.current = false; setBusy(false); onBusyChange?.(false); }
        }}>{busy ? "Encerrando…" : "Confirmar encerramento"}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
