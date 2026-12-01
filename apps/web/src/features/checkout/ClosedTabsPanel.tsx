"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, LockKeyholeOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/features/identity/identity-api";
import { errorMessage } from "./TabCheckout";

type Closing = {
  debt?: { amountInCents: number; paidInCents: number } | null;
  id: string; number: string; customerName: string | null; customerPhone: string | null;
  canReactivate: boolean; paidAt: string; amountInCents: number; method: keyof typeof methods; tableName: string | null;
};
type Detail = Closing & { openedAt: string | null; employee: { name: string }; payments?: { amountInCents: number; method: keyof typeof methods; createdAt: string }[]; itemsSnapshot: { id: string; productName: string; quantity: number; amountInCents: number }[] };
type SearchBy = "number" | "phone" | "name" | "recent";
type Results = { entries: Closing[]; hasMore: boolean };
const methods = { CASH: "Dinheiro", PIX: "Pix", DEBIT: "Débito", CREDIT: "Crédito" };
const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
const date = (value: string) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));

export function ClosedTabsPanel() {
  const id = useId();
  const [by, setBy] = useState<SearchBy>("number");
  const [value, setValue] = useState("");
  const [query, setQuery] = useState<{ by: SearchBy; value: string }>();
  const [results, setResults] = useState<Results>();
  const [detail, setDetail] = useState<Detail>();
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const queryMode = useRef<SearchBy>("recent");
  useEffect(() => {
    let active = true;
    apiRequest<Results>("checkout/history?by=recent").then((response) => {
      if (active && queryMode.current === "recent") { setResults(response); setQuery({ by: "recent", value: "" }); }
    }).catch((cause: unknown) => { if (active) setError(errorMessage(cause)); });
    const refresh = () => {
      if (pending.current || queryMode.current !== "recent") return;
      apiRequest<Results>("checkout/history?by=recent").then((response) => {
        if (active && queryMode.current === "recent") setResults(response);
      }).catch(() => {});
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("rms-tabs-closed", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); window.removeEventListener("rms-tabs-closed", refresh); };
  }, []);

  async function reactivate(entry: Closing) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      await apiRequest("checkout/history/" + entry.id + "/reactivate", "POST");

      setDetail(undefined);
      setResults((current) => current && ({ ...current, entries: current.entries.map((row) => row.number === entry.number ? { ...row, canReactivate: false } : row) }));
      window.dispatchEvent(new Event("rms-tabs-reactivated"));
    } catch (cause) { setError(errorMessage(cause)); }
    finally { pending.current = false; setBusy(false); }
  }

  async function search(target = 0, criteria: { by: SearchBy; value: string } = { by, value }) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    queryMode.current = criteria.by;
    try {
      const params = new URLSearchParams({ ...criteria, page: String(target) });
      const response = await apiRequest<Results>(`checkout/history?${params}`);
      queryMode.current = criteria.by;
      setResults(response); setQuery(criteria); setPage(target); setDetail(undefined);
      if (criteria.by === "recent") setValue("");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { pending.current = false; setBusy(false); }
  }
  async function open(paymentId: string) {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { setDetail(await apiRequest<Detail>(`checkout/history/${paymentId}`)); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { pending.current = false; setBusy(false); }
  }
  return <div className="closed-tabs-tool">

    {error && <p role="alert">{error}</p>}
    {detail ? <section className="closed-tab-detail">
      <div className="closed-tab-detail-toolbar">
        <Button variant="ghost" disabled={busy} onClick={() => setDetail(undefined)}><ArrowLeft />Resultados</Button>
        {detail.canReactivate && <Button className="closed-tab-reactivate" variant="ghost" disabled={busy} title="Disponível por até uma hora após o fechamento" onClick={() => void reactivate(detail)}><LockKeyholeOpen aria-hidden="true" />{busy ? "Reativando…" : "Reativar comanda"}</Button>}
      </div>
      <h2>Comanda {detail.number}{detail.customerName && " · " + detail.customerName}</h2>
      <p>Fechada · {detail.customerPhone ?? "Telefone não registrado"}</p>
      <dl><div><dt>Fechamento</dt><dd>{date(detail.paidAt)}</dd></div>
        {detail.openedAt && <div><dt>Abertura</dt><dd>{date(detail.openedAt)}</dd></div>}
        {detail.tableName && <div><dt>Mesa</dt><dd>{detail.tableName}</dd></div>}
        <div><dt>Pagamento</dt><dd>{detail.payments?.length ? detail.payments.map((payment) => methods[payment.method] + " · " + money(payment.amountInCents)).join(" / ") : (detail.debt ? "Encerrada com saldo devedor, sem pagamento no fechamento" : methods[detail.method])}</dd></div>
        <div><dt>Operador</dt><dd>{detail.employee.name}</dd></div>
      </dl>
      {detail.itemsSnapshot.length ? <ul>{detail.itemsSnapshot.map((item) => <li key={item.id}><span>{item.quantity}× {item.productName}</span><span>{money(item.amountInCents)}</span></li>)}</ul> : <p>Sem itens registrados neste fechamento.</p>}
      <strong>{detail.debt ? "Total consumido" : "Total pago"} {money(detail.amountInCents)}</strong>
      {detail.debt && <p>Saldo transferido para o cliente: {money(detail.debt.amountInCents)} · Pendente: {money(detail.debt.amountInCents - detail.debt.paidInCents)}</p>}
    </section> : <>
      <form className="workspace-lookup" onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <div className="closed-tabs-search-type" role="group" aria-label="Pesquisar comandas fechadas por">
          <Button type="button" variant="ghost" aria-pressed={by === "number"} onClick={() => { setBy("number"); setValue(""); }}>Número</Button>
          <span aria-hidden="true">|</span>
          <Button type="button" variant="ghost" aria-pressed={by === "name"} onClick={() => { setBy("name"); setValue(""); }}>Nome</Button>
          <span aria-hidden="true">|</span>
          <Button type="button" variant="ghost" aria-pressed={by === "phone"} onClick={() => { setBy("phone"); setValue(""); }}>Telefone</Button>
        </div>
        <Label htmlFor={id}>{by === "number" ? "Número da comanda fechada" : by === "name" ? "Nome do cliente" : "Telefone com DDD"}</Label>
        <div className="closed-tabs-search-input"><Input id={id} value={value} onChange={(event) => setValue(by === "name" ? event.target.value.slice(0, 100) : event.target.value.replace(/\D/g, "").slice(0, by === "number" ? 6 : 13))} inputMode={by === "name" ? "text" : "numeric"} pattern={by === "name" ? ".{2,100}" : by === "number" ? "[0-9]{1,6}" : "[0-9]{8,13}"} placeholder={by === "name" ? "Nome ou parte do nome" : by === "number" ? "Ex.: 02" : "Ex.: 11999999999"} required />
        <Button type="submit" variant="ghost" size="icon" aria-label={busy ? "Consultando fechamentos" : "Pesquisar fechamentos"} title="Pesquisar fechamentos" aria-busy={busy} disabled={busy || !value}><Search aria-hidden="true" className={busy ? "animate-pulse" : ""} /></Button></div>
      </form>
      {query && query.by !== "recent" && <Button variant="ghost" disabled={busy} onClick={() => void search(0, { by: "recent", value: "" })}>Limpar busca</Button>}
      {results && <section className="closed-tabs-results" aria-label="Fechamentos encontrados">
        <p role="status">{results.entries.length ? (query?.by === "recent" ? "Últimos 10 fechamentos" : "Resultados: " + query?.value) : "Nenhuma comanda fechada encontrada."}</p>
        {results.entries.map((entry) => <div className="closed-tabs-entry" key={entry.id}><button key={entry.id} disabled={busy} onClick={() => void open(entry.id)}>
          <span><strong>Comanda {entry.number}</strong><small>{entry.customerName ?? "Nome não registrado"} · {entry.customerPhone ?? "Telefone não registrado"}</small><small>{date(entry.paidAt)} · {entry.debt ? "Saldo devedor" : methods[entry.method]}</small></span><span>{money(entry.amountInCents)}<ArrowRight /></span>
        </button></div>)}
        <div className="closed-tabs-pagination"><Button variant="ghost" disabled={busy || page === 0} onClick={() => void search(page - 1, query)}>Anterior</Button><span>Página {page + 1}</span><Button variant="ghost" disabled={busy || !results.hasMore} onClick={() => void search(page + 1, query)}>Próxima</Button></div>
      </section>}
    </>}
  </div>;
}
