"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/features/identity/identity-api";
import { errorMessage } from "@/features/checkout/TabCheckout";
import { centsFromInput } from "@/features/checkout/payment-input";
import type { Customer } from "./CustomersPanel";
import "./customers.css";
const methods = { CASH: "Dinheiro", PIX: "Pix", DEBIT: "Débito", CREDIT: "Crédito" };
const money = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value / 100);
const date = (value: string) => new Date(value).toLocaleString("pt-BR");
type Receipt = { amountInCents: number; method: keyof typeof methods; createdAt: string; employee?: { name: string } };
type Account = Customer & { balanceInCents: number };
type Closing = { id: string; number: string; paidAt: string; amountInCents: number; tableName: string | null; employee: { name: string }; payments: Receipt[]; itemsSnapshot: { id: string; productName: string; quantity: number; amountInCents: number; orderedAt?: string; waiterName?: string | null }[]; debt: { id: string; amountInCents: number; paidInCents: number; receipts: Receipt[] } | null };
type Detail = Account & { closings: Closing[] };
export function CustomerAccounts() {
  const [rows, setRows] = useState<Account[]>([]), [detail, setDetail] = useState<Detail>();
  const [search, setSearch] = useState(""), [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const attempt = useRef<{ key: string; id: string } | null>(null);
  useEffect(() => {
    let active = true;
    apiRequest<Account[]>("customers/accounts").then((data) => { if (active) setRows(data); }).catch((cause) => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; };
  }, []);
  async function open(id: string) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { setDetail(await apiRequest<Detail>(`customers/${id}/account`)); }
    catch (cause) { setError(errorMessage(cause)); } finally { pending.current = false; setBusy(false); }
  }
  return <section>
    {error && <p role="alert">{error}</p>}
    {detail ? <div className="customer-account-detail">
      <Button variant="ghost" disabled={busy} onClick={() => setDetail(undefined)}><ArrowLeft />Clientes</Button>
      <h2>{detail.name}</h2><p>{detail.phone}</p><p>Saldo do cliente: <strong>{money(detail.balanceInCents)}</strong></p>
      <h3>Histórico de consumo e recebimentos</h3>
      {!detail.closings.length && <p>Nenhuma comanda encerrada para este cadastro.</p>}
      {detail.closings.map((closing) => <article key={closing.id}>
        <h3>Comanda {closing.number}{closing.tableName && ` · Mesa ${closing.tableName}`}</h3>
        <p>Encerrada em {date(closing.paidAt)} · {closing.employee.name}{closing.debt ? " · Saldo devedor" : " · Quitada"}</p>
        <ul>{closing.itemsSnapshot.map((item) => <li key={item.id}>{item.quantity}× {item.productName} · {money(item.amountInCents)}{item.orderedAt && <span> · Consumido em {date(item.orderedAt)}</span>}{item.waiterName && <span> · {item.waiterName}</span>}</li>)}</ul>
        <p>Total consumido: {money(closing.amountInCents)}</p>
        {closing.payments.map((payment, index) => <p key={index}>Recebido na comanda: {money(payment.amountInCents)} · {methods[payment.method]} · {date(payment.createdAt)}</p>)}
        {closing.debt && <>
          <p>Saldo transferido para a conta do cliente: {money(closing.debt.amountInCents)} · Ainda pendente: {money(closing.debt.amountInCents - closing.debt.paidInCents)}</p>
          {closing.debt.receipts.map((payment, index) => <p key={index}>Recebido posteriormente: {money(payment.amountInCents)} · {methods[payment.method]} · {date(payment.createdAt)} · {payment.employee?.name}</p>)}
          {closing.debt.paidInCents < closing.debt.amountInCents && <form className="customer-account-payment" onSubmit={async (event) => {
            event.preventDefault(); if (pending.current || !closing.debt) return;
            const data = new FormData(event.currentTarget), amount = centsFromInput(String(data.get("amount")));
            if (amount === null || amount <= 0) { setError("Informe um valor positivo."); return; }
            const payload = { amountInCents: amount, expectedBalanceInCents: closing.debt.amountInCents - closing.debt.paidInCents, method: data.get("method") };
            const key = closing.debt.id + JSON.stringify(payload);
            if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
            pending.current = true; setBusy(true); setError("");
            try {
              await apiRequest(`customers/debts/${closing.debt.id}/payments`, "POST", { ...payload, requestId: attempt.current.id });
              attempt.current = null;
              const [updated, accounts] = await Promise.all([apiRequest<Detail>(`customers/${detail.id}/account`), apiRequest<Account[]>("customers/accounts")]);
              setDetail(updated); setRows(accounts);
            } catch (cause) { setError(errorMessage(cause)); } finally { pending.current = false; setBusy(false); }
          }}><label>Valor recebido (R$)<Input name="amount" inputMode="decimal" placeholder="Ex.: 25,50" disabled={busy} required /></label><label>Método<select name="method" disabled={busy}>{Object.entries(methods).map(([method, label]) => <option key={method} value={method}>{label}</option>)}</select></label><Button type="submit" disabled={busy}>{busy ? "Registrando…" : "Registrar recebimento"}</Button></form>}
        </>}
      </article>)}
    </div> : <>
      <p className="customer-hint">Saldos negativos são valores pendentes de comandas encerradas com saldo devedor. Abra o cliente para conferir consumo e pagamentos.</p>
      <form onSubmit={async (event) => { event.preventDefault(); if (pending.current) return; pending.current = true; setBusy(true); setError(""); try { setRows(await apiRequest<Account[]>("customers/accounts?search=" + encodeURIComponent(search))); } catch (cause) { setError(errorMessage(cause)); } finally { pending.current = false; setBusy(false); } }}><div className="closed-tabs-search-input"><Input aria-label="Pesquisar clientes" placeholder="Nome ou telefone" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} /><Button variant="ghost" type="submit" size="icon" aria-label="Pesquisar clientes" disabled={busy}><Search /></Button></div></form>
      <div className="customer-account-list">{rows.map((customer) => <button key={customer.id} disabled={busy} onClick={() => void open(customer.id)}><span>{customer.name}<small>{customer.phone}</small></span><strong>{money(customer.balanceInCents)}</strong></button>)}</div>
      {!rows.length && <p className="customer-hint">Nenhum cliente encontrado.</p>}
    </>}
  </section>;
}
