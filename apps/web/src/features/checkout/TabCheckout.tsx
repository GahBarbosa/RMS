"use client";

import "./tab-checkout.css";
import { CreditCloseButton } from "@/features/customers/CreditCloseButton";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { useId, useRef, useState, type ReactNode } from "react";
import { apiRequest } from "@/features/identity/identity-api";
import { centsFromInput } from "./payment-input";

import { afterPartialPayment, normalizeStatement, type Statement, type CheckoutItem as Item, type PaymentMethod as Method } from "./statement-state";
export type { Statement } from "./statement-state";
const methods = { CASH: "Dinheiro", PIX: "Pix", DEBIT: "Débito", CREDIT: "Crédito" };
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const format = (cents: number) => money.format(cents / 100);
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Não foi possível concluir a operação.";

export function TabCheckout({ statement, onPaid, onBusyChange, title, canCancel = false }: {
  statement: Statement; title?: ReactNode; canCancel?: boolean;
  onPaid: (message: string) => void; onBusyChange?: (busy: boolean) => void;
}) {
  const [storedStatement, setCurrent] = useState(() => normalizeStatement(statement));
  const current = normalizeStatement(storedStatement);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [partial, setPartial] = useState(false);
  const [amount, setAmount] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [cancelItem, setCancelItem] = useState<Item | null>(null);
  const reasonId = useId();
  const [reason, setReason] = useState("");
  const pending = useRef(false);
  const paymentAttempt = useRef<{ payload: string; id: string } | null>(null);
  const remaining = current.remainingInCents;
  const names = (current.customerName ?? "").trim().split(/\s+/);
  function markBusy(value: boolean) { pending.current = value; setBusy(value); onBusyChange?.(value); }

  async function refresh() {
    try { setCurrent(normalizeStatement(await apiRequest<Statement>("checkout/" + current.number))); setError(""); }
    catch (cause) { setError(errorMessage(cause)); }
  }
  async function cancel(item: Item) {
    if (pending.current) return;
    markBusy(true); setError("");
    try {
      setCurrent(normalizeStatement(await apiRequest<Statement>("checkout/" + current.number + "/items/" + item.id + "/cancel", "POST", { reason })));
      setSelected(null); setCancelItem(null); setReason(""); paymentAttempt.current = null;

      window.dispatchEvent(new Event("rms-order-items-changed"));
    } catch (cause) { setError(errorMessage(cause)); }
    finally { markBusy(false); }
  }
  return <section className="ri-employees checkout-statement">
    <header className="checkout-identity">
      {title ?? <h2>Comanda <strong>{current.number}</strong>{current.customerName && " · " + current.customerName}</h2>}
    </header>
    <h3 className="checkout-products-title">Dados do cliente</h3>
    <dl className="checkout-customer-data">
      <div><dt>Nome</dt><dd>{names[0] || "Não registrado"}</dd></div>
      <div><dt>Sobrenome</dt><dd>{names.slice(1).join(" ") || "—"}</dd></div>
      <div><dt>Telefone</dt><dd>{current.customerPhone || "Não registrado"}</dd></div>
      <div><dt>Mesa</dt><dd>{current.table || "Sem mesa"}</dd></div>
    </dl>
    <h3 className="checkout-products-title">Produtos</h3>
    {current.items.length === 0 && <p>Sem consumo registrado.</p>}
    <ul>{current.items.map((item) => <li key={item.id}>
      <button className="checkout-item-trigger checkout-price-row" type="button" aria-expanded={selected === item.id} disabled={busy} onClick={() => { setSelected(selected === item.id ? null : item.id); setReason(""); }}>
        <span>{item.quantity}× {item.productName}</span><span className="checkout-price-dots" aria-hidden="true" /><span className="checkout-price-value">{format(item.amountInCents)}</span>
      </button>
      {selected === item.id && <div className="checkout-item-details">
        <p>Garçom: {item.waiterName || "Não registrado neste pedido"}</p>
        {item.orderedAt && <p>Pedido em {new Date(item.orderedAt).toLocaleString("pt-BR")}</p>}
        {item.participants && item.participants.length > 1 && <p>Dividido entre comandas {item.participants.join(", ")}.</p>}
        {canCancel && <button type="button" className="checkout-text-action" disabled={busy} onClick={() => { setCancelItem(item); setReason(""); setError(""); }}>Cancelar produto</button>}
      </div>}
    </li>)}</ul>
    <hr className="checkout-total-separator" />
    <div className="checkout-price-row checkout-price-total"><strong>Total da comanda</strong><strong className="checkout-price-value">{format(current.amountInCents)}</strong></div>
    {current.paidInCents > 0 && <div className="checkout-payment-summary">
      <div className="checkout-price-row"><span>Já pago</span><span className="checkout-price-value">{format(current.paidInCents)}</span></div>
      <div className="checkout-price-row"><strong>Saldo a pagar</strong><strong className="checkout-price-value">{format(remaining)}</strong></div>
      <ul>{current.payments.map((payment, index) => <li className="checkout-price-row" key={index}><span>{methods[payment.method]}</span><span className="checkout-price-value">{format(payment.amountInCents)}</span></li>)}</ul>
    </div>}
    {error && <p role="alert">{error} <button type="button" className="checkout-text-action" disabled={busy} onClick={() => void refresh()}>Atualizar comanda</button></p>}

    <form className="ri-form" onSubmit={async (event) => {
      event.preventDefault();
      if (pending.current) return;
      const method = String(new FormData(event.currentTarget).get("method")) as Method;
      const cents = partial ? centsFromInput(amount) : remaining;
      if (cents === null || cents < 0 || cents > remaining || (cents === 0 && remaining > 0)) { setError("Informe um valor positivo de até o saldo em aberto."); return; }
      const payload = { method, amountInCents: cents, openedAt: current.openedAt, expectedBalanceInCents: remaining };
      const serialized = JSON.stringify(payload);
      if (!paymentAttempt.current || paymentAttempt.current.payload !== serialized) paymentAttempt.current = { payload: serialized, id: crypto.randomUUID() };
      markBusy(true); setError("");
      try {
        const response = await apiRequest<{ closed: boolean; remainingInCents: number; statement?: Statement }>("checkout/" + current.number, "POST", { ...payload, requestId: paymentAttempt.current.id });
        paymentAttempt.current = null;
        if (response.closed) {
          window.dispatchEvent(new Event("rms-tabs-closed"));
          onPaid("Comanda " + current.number + " fechada. Total registrado: " + format(current.amountInCents) + ".");
        } else {
          setCurrent((previous) => afterPartialPayment(previous, response));
          setAmount("");

          if (!response.statement) await refresh();
        }
      } catch (cause) { setError(errorMessage(cause)); }
      finally { markBusy(false); }
    }}>
      <div className="checkout-payment-heading"><h3>Forma de pagamento</h3><button type="button" className="checkout-text-action" disabled={busy} aria-pressed={partial} onClick={() => { setPartial(!partial); setAmount(""); }}>{partial ? "Pagar saldo completo" : "Pagamento parcial"}</button></div>
      <fieldset className="checkout-payment-methods" disabled={busy}>
        <legend className="sr-only">Selecione a forma de pagamento</legend>
        {Object.entries(methods).map(([method, label]) => <label key={method}><input type="radio" name="method" value={method} required />{label}</label>)}
      </fieldset>
      {partial && <label className="checkout-partial-amount">Valor deste pagamento (R$)<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Ex.: 25,50" required disabled={busy} /><small>Saldo: {format(remaining)}</small></label>}
      <button className="ri-primary" disabled={busy}>{busy ? "Registrando…" : partial ? "Registrar pagamento parcial" : remaining ? "Pagar saldo e fechar" : "Fechar comanda"}</button>
    </form>
    {canCancel && <CreditCloseButton statement={current} disabled={busy} onBusyChange={markBusy} onClosed={() => onPaid("Comanda encerrada com saldo na conta do cliente.")} />}
    <AlertDialog open={!!cancelItem} onOpenChange={(open) => { if (!open && !busy) { setCancelItem(null); setReason(""); } }}>
      <AlertDialogContent className="rms-cancel-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar {cancelItem?.productName}?</AlertDialogTitle>
          <AlertDialogDescription>Esta ação cancela todas as {cancelItem?.quantity} unidade(s) do produto{cancelItem?.participants && cancelItem.participants.length > 1 ? " e afeta as comandas " + cancelItem.participants.join(", ") : ""}. Informe o motivo antes de confirmar.</AlertDialogDescription>
        </AlertDialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); if (cancelItem && reason.trim().length >= 3) void cancel(cancelItem); }}>
          <label className="rms-cancel-reason" htmlFor={reasonId}>Motivo do cancelamento<Input id={reasonId} value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={300} disabled={busy} required /></label>
          {error && <p role="alert">{error}</p>}
          <AlertDialogFooter><AlertDialogCancel type="button" variant="ghost" disabled={busy}>Voltar</AlertDialogCancel><AlertDialogAction type="submit" disabled={busy || reason.trim().length < 3}>{busy ? "Cancelando…" : "Confirmar cancelamento"}</AlertDialogAction></AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
