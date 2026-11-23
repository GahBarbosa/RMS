"use client";
import { useEffect, useState } from "react";
import { CustomerPicker, type Customer } from "@/features/customers/CustomersPanel";
import { CreditCloseButton } from "@/features/customers/CreditCloseButton";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/features/identity/identity-api";
import { errorMessage, type Statement } from "@/features/checkout/TabCheckout";
import type { RestaurantTable } from "@/features/orders/types";
import { subscribeReceptionRefresh } from "./refresh";
import { getTables } from "@/features/orders/service-sessions.api";

export function OpenTabPanel() {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <form className="reception-form" onSubmit={async (event) => {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    setBusy(true); setError("");
    try {
      await apiRequest("operations/tabs", "POST", { number: data.get("number"), ...(customer ? { customerId: customer.id } : { customerName: data.get("customerName"), customerPhone: data.get("customerPhone") }) });
       form.reset(); setCustomer(null); window.dispatchEvent(new Event("rms-reception-changed"));
    } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }}>
    <p>Identifique o cliente para iniciar o atendimento.</p>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy}>
      <label>Número da comanda<input name="number" inputMode="numeric" pattern="[0-9]{1,6}" maxLength={6} required /></label>
      <CustomerPicker selected={customer} onSelect={setCustomer} />
      {!customer && <><p className="customer-hint">Ou informe os dados para uma comanda avulsa. Fiado exige cadastro de cliente.</p><label>Nome completo<input name="customerName" autoComplete="name" minLength={2} maxLength={100} required /></label>
      <label>Telefone<input name="customerPhone" type="tel" autoComplete="tel" minLength={8} maxLength={25} required /></label></>}
      <Button type="submit">{busy ? "Abrindo…" : "Abrir comanda"}</Button>
    </fieldset>
  </form>;
}

export function CloseTabPanel() {
  const [number, setNumber] = useState(""), [statement, setStatement] = useState<Statement>();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [tabs, setTabs] = useState<{ number: string; customerName: string | null; closedAt: string | null }[]>([]);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () => apiRequest<typeof tabs>("operations/tabs").then((rows) => { if (active) setTabs(rows.filter((row) => !row.closedAt)); }).catch((cause: unknown) => { if (active) setError(errorMessage(cause)); });
    void load();
    const unsubscribe = subscribeReceptionRefresh(load);
    const refresh = () => setAttempt((value) => value + 1);
    window.addEventListener("rms-reception-changed", refresh); window.addEventListener("rms-tabs-reactivated", refresh);
    return () => { active = false; unsubscribe(); window.removeEventListener("rms-reception-changed", refresh); window.removeEventListener("rms-tabs-reactivated", refresh); };
  }, [attempt]);
  async function load(value: string) {
    setBusy(true); setError("");  setStatement(undefined);
    try { setStatement(await apiRequest<Statement>("checkout/" + encodeURIComponent(value))); }
    catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
  }
  return <div>
    <p className="reception-description">Consulte o saldo. A portaria só fecha comandas sem débito.</p>
    <form onSubmit={(event) => { event.preventDefault(); void load(number); }}><div className="closed-tabs-search-input">
      <Input aria-label="Número da comanda" value={number} onChange={(event) => setNumber(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" pattern="[0-9]{1,6}" required placeholder="Número da comanda" />
      <Button type="submit" variant="ghost" size="icon" aria-label="Consultar comanda" disabled={busy || !number}><Search /></Button>
    </div></form>
    {error && <p role="alert">{error}</p>}
    {statement && <section className="reception-statement"><h3>Comanda {statement.number} · {statement.customerName}</h3><p>{statement.customerPhone}{statement.table && " · Mesa " + statement.table}</p>
      <p>Saldo devedor: {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(statement.remainingInCents / 100)}</p>
      {statement.remainingInCents === 0 ? <Button disabled={busy} onClick={async () => {
        setBusy(true); setError("");
        try {
          await apiRequest("checkout/" + statement.number + "/close-no-debt", "POST", { method: "CASH", amountInCents: 0, expectedBalanceInCents: 0, openedAt: statement.openedAt, requestId: crypto.randomUUID() });
           setStatement(undefined); window.dispatchEvent(new Event("rms-reception-changed")); window.dispatchEvent(new Event("rms-tabs-closed"));
        } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
      }}>Fechar comanda sem débito</Button> : <p>Encaminhe o cliente ao caixa para quitar o saldo.</p>}
      <CreditCloseButton statement={statement} disabled={busy} onBusyChange={setBusy} onClosed={() => { setStatement(undefined); window.dispatchEvent(new Event("rms-reception-changed")); }} />
    </section>}
    <div className="reception-list">{tabs.filter((tab) => tab.number.includes(number)).map((tab) => <button type="button" disabled={busy} key={tab.number} onClick={() => void load(tab.number)}><strong>{tab.number}</strong><span>{tab.customerName}</span></button>)}</div>
  </div>;
}

export function ReceptionTablesPanel() {
  const [rows, setRows] = useState<RestaurantTable[]>([]), [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => getTables().then((tables) => { if (active) { setRows(tables); setError(""); } }).catch((cause: unknown) => { if (active) setError(errorMessage(cause)); });
    const unsubscribe = subscribeReceptionRefresh(refresh);
    void refresh(); const timer = window.setInterval(() => void refresh(), 15000);
    window.addEventListener("rms-reception-changed", refresh);
    return () => { active = false; unsubscribe(); window.clearInterval(timer); window.removeEventListener("rms-reception-changed", refresh); };
  }, []);
  return <section>{error && <p role="alert">{error}</p>}{[...new Set(rows.map((table) => table.sector))].map((sector) => <details className="reception-tables-sector" key={sector} open><summary>{sector}</summary><div className="reception-table-grid">{rows.filter((table) => table.sector === sector).map((table) => <details key={table.id} data-status={table.status}><summary aria-label={"Mesa " + table.name + (table.status === "FREE" ? " livre" : " ocupada")}>{table.name}</summary><p>{table.status === "FREE" ? "Livre" : "Comandas: " + table.tabNumbers.join(", ")}</p></details>)}</div></details>)}</section>;
}
