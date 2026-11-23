"use client";
import { useRef, useState } from "react";
import { Package, Plus, ArrowLeftRight, ClipboardCheck, History, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { apiRequest } from "@/features/identity/identity-api";
import type { WorkspaceAction } from "@/features/workspace/Workspace";
import { refreshStockAfterMutation, stockDate, useStock } from "./stock-store";
import "./stock.css";
const errorMessage = (cause: unknown) => cause instanceof Error ? cause.message : "Não foi possível salvar.";
const number = (value: number) => value.toLocaleString("pt-BR");
const date = (value: string) => new Date(value).toLocaleString("pt-BR");

export function StockRegisterPanel() {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const pending = useRef(false);
  return <form className="stock-form" onSubmit={async (event) => {
    event.preventDefault(); if (pending.current) return; const form = event.currentTarget, data = new FormData(form); pending.current = true; setBusy(true); setError("");
    try { await apiRequest("operations/stock", "POST", { name: data.get("name"), unit: data.get("unit"), minimum: Number(data.get("minimum")) }); form.reset(); await refreshStockAfterMutation(); }
    catch (cause) { setError(errorMessage(cause)); } finally { pending.current = false; setBusy(false); }
  }}>
    <p className="stock-description">Cadastre produtos e insumos armazenados. Para frações, use uma unidade menor, como g ou ml.</p>
    {error && <p role="alert">{error}</p>}
    <fieldset disabled={busy}><label>Nome do produto ou insumo<Input name="name" minLength={2} maxLength={100} required placeholder="Ex.: Queijo muçarela" /></label><label>Unidade de controle<select name="unit"><option value="un">Unidade (un)</option><option value="g">Grama (g)</option><option value="ml">Mililitro (ml)</option><option value="kg">Quilograma inteiro (kg)</option><option value="l">Litro inteiro (l)</option><option value="cx">Caixa (cx)</option></select></label><label>Estoque mínimo<Input name="minimum" type="number" min={0} max={1000000000} step={1} defaultValue={0} required /></label><Button type="submit">{busy ? "Cadastrando…" : "Cadastrar produto"}</Button></fieldset>
  </form>;
}

export function StockBalancesPanel({ lowOnly = false }: { lowOnly?: boolean }) {
  const { items, loading, error } = useStock();
  const [search, setSearch] = useState("");
  const visible = items?.filter((item) => (!lowOnly || item.quantity <= item.minimum) && item.name.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  return <div className="stock-tool">
    <p className="stock-description">{lowOnly ? "Produtos zerados ou no mínimo/abaixo dele. Confira a necessidade de reposição." : "Saldo atual por produto, na unidade cadastrada."}</p>
    <Input aria-label="Buscar produto no estoque" placeholder="Buscar produto" value={search} onChange={(event) => setSearch(event.target.value)} />
    {error && <p role="alert">{error}</p>}
    {loading && !items && <p role="status">Carregando estoque…</p>}
    <div className="stock-balance-list">{visible?.map((item) => <div key={item.id}><span>{item.name}<small>Mínimo {number(item.minimum)} {item.unit}{item.quantity <= item.minimum ? " · Repor" : ""}</small></span><span>{number(item.quantity)} <small>{item.unit}</small></span></div>)}</div>
    {visible?.length === 0 && <p className="stock-description">{lowOnly ? "Nenhum produto precisa de reposição." : "Nenhum produto encontrado."}</p>}
  </div>;
}

export function StockMovementPanel() {
  const { items, loading, error: loadError } = useStock();
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const pending = useRef(false), attempt = useRef<{ key: string; id: string } | null>(null);
  const item = items?.find((entry) => entry.id === id);
  return <form className="stock-form" onSubmit={async (event) => {
    event.preventDefault(); if (pending.current || !item) return;
    const form = event.currentTarget, data = new FormData(form), direction = data.get("direction");
    const payload = { delta: Number(data.get("quantity")) * (direction === "in" ? 1 : -1), reason: `${direction === "loss" ? "Perda/desperdício: " : ""}${String(data.get("reason")).trim()}` };
    const key = item.id + JSON.stringify(payload);
    if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
    pending.current = true; setBusy(true); setError("");
    try { await apiRequest(`operations/stock/${item.id}/movements`, "POST", { ...payload, requestId: attempt.current.id }); attempt.current = null; form.reset(); setId(""); await refreshStockAfterMutation(); }
    catch (cause) { setError(errorMessage(cause)); } finally { pending.current = false; setBusy(false); }
  }}>
    <p className="stock-description">Registre recebimentos, consumo interno, perdas ou correções, sempre com o motivo.</p>
    {(error || loadError) && <p role="alert">{error || loadError}</p>}
    <fieldset disabled={busy || loading}><label>Produto<select value={id} onChange={(event) => setId(event.target.value)} required><option value="">Selecione um produto</option>{items?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      {item && <p className="stock-description">Saldo atual: {number(item.quantity)} {item.unit}</p>}
      <label>Tipo<select name="direction"><option value="in">Entrada</option><option value="out">Saída</option><option value="loss">Perda ou desperdício</option></select></label><label>Quantidade{item && ` (${item.unit})`}<Input name="quantity" type="number" min={1} max={1000000000} step={1} required /></label><label>Motivo<Input name="reason" required minLength={2} maxLength={170} placeholder="Ex.: Recebimento de mercadoria" /></label><Button type="submit" disabled={!item}>{busy ? "Registrando…" : "Registrar movimentação"}</Button>
    </fieldset>
  </form>;
}

type CountPayload = { itemId: string; requestId: string; day: string; quantity: number; expectedQuantity: number; notes: string; name: string; unit: string };
export function StockDailyCountPanel() {
  const { items, loading, error: loadError } = useStock();
  const [id, setId] = useState("");
  const [confirmation, setConfirmation] = useState<CountPayload | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const pending = useRef(false), attempt = useRef<{ key: string; id: string } | null>(null);
  const item = items?.find((entry) => entry.id === id);
  const today = stockDate();
  const counted = item?.counts.some((count) => count.day.slice(0, 10) === today);
  return <div>
    <form className="stock-form" onSubmit={(event) => {
      event.preventDefault(); if (!item || counted || pending.current) return;
      const data = new FormData(event.currentTarget);
      const payload = { itemId: item.id, day: stockDate(), quantity: Number(data.get("quantity")), expectedQuantity: item.quantity, notes: String(data.get("notes")).trim(), name: item.name, unit: item.unit };
      const key = JSON.stringify(payload);
      if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
      setError(""); setConfirmation({ ...payload, requestId: attempt.current.id });
    }}>
      <p className="stock-description">Informe quanto existe fisicamente hoje. A contagem substitui o saldo atual e registra a diferença. Uma contagem por produto por dia.</p>
      <p className="stock-description">Data: {today.split("-").reverse().join("/")}</p>
      {(error || loadError) && <p role="alert">{error || loadError}</p>}
      <fieldset disabled={busy || loading}><label>Produto<select value={id} onChange={(event) => { setId(event.target.value); setError(""); }} required><option value="">Selecione um produto</option>{items?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
        {item && <p className="stock-description">Saldo do sistema: {number(item.quantity)} {item.unit}{counted && " · Contagem de hoje já registrada. Correções devem ser feitas em movimentações."}</p>}
        <label>Quantidade contada{item && ` (${item.unit})`}<Input key={id} name="quantity" type="number" min={0} max={2147483647} step={1} disabled={counted} required /></label><label>Observação<Input name="notes" minLength={2} maxLength={200} placeholder="Ex.: Conferência de abertura" required disabled={counted} /></label><Button type="submit" disabled={!item || counted}>Conferir lançamento</Button>
      </fieldset>
    </form>
    <AlertDialog open={!!confirmation} onOpenChange={(open) => { if (!open && !busy) setConfirmation(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Confirmar contagem diária?</AlertDialogTitle><AlertDialogDescription>{confirmation && `${confirmation.name}: saldo anterior ${number(confirmation.expectedQuantity)} ${confirmation.unit}, contado ${number(confirmation.quantity)} ${confirmation.unit}. Ajuste de ${number(confirmation.quantity - confirmation.expectedQuantity)} ${confirmation.unit}.`}</AlertDialogDescription></AlertDialogHeader>
      {error && <p role="alert">{error}</p>}
      <AlertDialogFooter><AlertDialogCancel variant="ghost" disabled={busy}>Revisar</AlertDialogCancel><Button disabled={busy} onClick={async () => {
        if (!confirmation || pending.current) return;
        pending.current = true; setBusy(true); setError("");
        try { const { itemId, requestId, day, quantity, expectedQuantity, notes } = confirmation; const payload = { requestId, day, quantity, expectedQuantity, notes }; await apiRequest(`operations/stock/${itemId}/counts`, "POST", payload); attempt.current = null; setConfirmation(null); setId(""); await refreshStockAfterMutation(); }
        catch (cause) { setError(errorMessage(cause)); } finally { pending.current = false; setBusy(false); }
      }}>{busy ? "Salvando…" : "Confirmar saldo contado"}</Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </div>;
}

export function StockHistoryPanel() {
  const { items, loading, error } = useStock();
  const [id, setId] = useState("");
  const selected = items?.filter((item) => !id || item.id === id) ?? [];
  const history = selected.flatMap((item) => [
    ...item.movements.map((movement) => ({ key: movement.id, at: movement.createdAt, name: item.name, title: `${movement.delta > 0 ? "+" : ""}${number(movement.delta)} ${item.unit}`, description: movement.reason, employee: movement.employee.name })),
    ...item.counts.map((count) => ({ key: count.id, at: count.createdAt, name: item.name, title: `Contagem ${count.day.slice(0, 10).split("-").reverse().join("/")}: ${number(count.countedQuantity)} ${item.unit}`, description: `Anterior: ${number(count.previousQuantity)} · Diferença: ${number(count.difference)} · ${count.notes}`, employee: count.employee.name })),
  ]).sort((a, b) => b.at.localeCompare(a.at));
  return <div className="stock-tool"><p className="stock-description">Últimas 10 movimentações e 10 contagens por produto, com data e responsável. O ajuste da contagem aparece também nas movimentações.</p><label>Produto<select value={id} onChange={(event) => setId(event.target.value)}><option value="">Todos os produtos</option>{items?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {error && <p role="alert">{error}</p>}{loading && !items && <p role="status">Carregando histórico…</p>}
    <div className="stock-history">{history.map((entry) => <article key={entry.key}><h3>{entry.name} · {entry.title}</h3><p>{entry.description}</p><small>{date(entry.at)} · {entry.employee}</small></article>)}</div>
    {!history.length && items && <p className="stock-description">Nenhuma movimentação ou contagem registrada.</p>}
  </div>;
}

export function stockActions(): WorkspaceAction[] {
  return [
    { id: "stock", title: "Saldos de estoque", group: "Estoque", icon: <Package />, content: () => <StockBalancesPanel /> },
    { id: "stock-register", title: "Cadastrar produto", group: "Estoque", icon: <Plus />, content: () => <StockRegisterPanel /> },
    { id: "stock-count", title: "Lançar saldo diário", group: "Estoque", icon: <ClipboardCheck />, content: () => <StockDailyCountPanel /> },
    { id: "stock-move", title: "Entradas, saídas e perdas", group: "Estoque", icon: <ArrowLeftRight />, content: () => <StockMovementPanel /> },
    { id: "stock-low", title: "Necessidade de reposição", group: "Estoque", icon: <TriangleAlert />, content: () => <StockBalancesPanel lowOnly /> },
    { id: "stock-history", title: "Histórico de estoque", group: "Estoque", icon: <History />, content: () => <StockHistoryPanel /> },
  ];
}
