"use client";

import { useEffect, useState } from "react";
import { Search, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/features/identity/identity-api";
import { errorMessage } from "@/features/checkout/TabCheckout";
import "./customers.css";

export type Customer = { id: string; name: string; phone: string };
export function CustomerPicker({ selected, onSelect }: { selected: Customer | null; onSelect: (customer: Customer | null) => void }) {
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const load = () => apiRequest<Customer[]>("customers?search=" + encodeURIComponent(query)).then((data) => { if (active) { setRows(data); setError(""); } }).catch((cause) => { if (active) setError(errorMessage(cause)); }).finally(() => { if (active) setLoading(false); });
    void load(); window.addEventListener("rms-customers-changed", load);
    return () => { active = false; window.removeEventListener("rms-customers-changed", load); };
  }, [query]);
  if (selected) return <div className="customer-selected"><UserRound aria-hidden="true" /><span>{selected.name}<small>{selected.phone}</small></span><Button variant="ghost" size="icon" aria-label="Trocar cliente" onClick={() => onSelect(null)}><X /></Button></div>;
  return <div className="customer-picker">
    <label>Cliente cadastrado<div className="closed-tabs-search-input"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou telefone" maxLength={100} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); setLoading(true); setQuery(search); if (search === query) setLoading(false); } }} /><Button type="button" variant="ghost" size="icon" aria-label="Pesquisar clientes" onClick={() => { if (query !== search) { setLoading(true); setQuery(search); } }}><Search /></Button></div></label>
    {loading && <p role="status">Carregando clientes…</p>}
    {error && <p role="alert">{error}</p>}
    <div className="customer-picker-results">{rows.slice(0, query ? 50 : 8).map((customer) => <button type="button" key={customer.id} onClick={() => onSelect(customer)}><UserRound aria-hidden="true" /><span>{customer.name}<small>{customer.phone}</small></span></button>)}</div>
    {!loading && !rows.length && <p className="customer-hint">Nenhum cliente encontrado.</p>}
    {!query && rows.length > 8 && <p className="customer-hint">Pesquise para encontrar os demais clientes.</p>}
  </div>;
}

export function CustomersPanel() {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  return <div className="customer-registration">
    <p className="customer-hint">Cadastre clientes recorrentes para reutilizar os dados nas próximas comandas.</p>
    <form className="reception-form" onSubmit={async (event) => {
      event.preventDefault(); const form = event.currentTarget, data = new FormData(form); setBusy(true); setError("");
      try { const customer = await apiRequest<Customer>("customers", "POST", { name: data.get("name"), phone: data.get("phone") }); form.reset(); setSelected(customer); window.dispatchEvent(new Event("rms-customers-changed")); }
      catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
    }}>
      <fieldset disabled={busy}><label>Nome completo<Input name="name" minLength={2} maxLength={100} autoComplete="name" required /></label><label>Telefone com DDD<Input name="phone" type="tel" minLength={8} maxLength={25} autoComplete="tel" required /></label><Button type="submit">{busy ? "Cadastrando…" : "Cadastrar cliente"}</Button></fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
    <CustomerPicker selected={selected} onSelect={setSelected} />
  </div>;
}
