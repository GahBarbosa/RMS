"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/features/identity/identity-api";
import { errorMessage } from "@/features/checkout/TabCheckout";
import type { RestaurantTable } from "@/features/orders/types";
import { subscribeReceptionRefresh } from "./refresh";
import { ScheduleSpaceFields, type ScheduleSpaces } from "./ScheduleSpaceFields";
import { getTables } from "@/features/orders/service-sessions.api";

type Kind = "RESERVATION" | "APPOINTMENT" | "EVENT";
type Status = "PLANNED" | "CONFIRMED" | "COMPLETED" | "CANCELED";
type Entry = ScheduleSpaces & {
  id: string; kind: Kind; status: Status; title: string; customerName: string | null; customerPhone: string | null;
  guestCount: number | null; tableId: string | null; startsAt: string; endsAt: string; notes: string | null; updatedAt: string;
};
const kinds = { RESERVATION: "Reserva", APPOINTMENT: "Compromisso operacional", EVENT: "Evento" };
const statuses = { PLANNED: "Agendado", CONFIRMED: "Confirmado", COMPLETED: "Concluído", CANCELED: "Cancelado" };
const dayKey = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const localInput = (value: string) => { const date = new Date(value); return dayKey(date) + "T" + String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0"); };

function entryPeriod(startsAt: string, endsAt: string) {
  const start = new Date(startsAt), end = new Date(endsAt);
  const options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  if (dayKey(start) !== dayKey(end)) {
    Object.assign(options, { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  return `${start.toLocaleString("pt-BR", options)} – ${end.toLocaleString("pt-BR", options)}`;
}

export function CalendarPanel({ kind }: { kind?: Kind }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = useState(() => dayKey(new Date()));
  const [rows, setRows] = useState<Entry[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const editor = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (editing) editor.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [editing]);

  useEffect(() => {
    let active = true;
    const from = new Date(month.getFullYear(), month.getMonth(), 1);
    const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
    const load = () => Promise.all([apiRequest<Entry[]>("reception/schedule?" + params), getTables()]).then(([entries, tableRows]) => {
      if (active) { setRows(entries); setTables(tableRows); setError(""); }
    }).catch((cause: unknown) => { if (active) setError(errorMessage(cause)); }).finally(() => { if (active) setLoading(false); });
    void load();
    const unsubscribe = subscribeReceptionRefresh(load);
    return () => { active = false; unsubscribe(); };
  }, [month, attempt]);

  useEffect(() => {
    const refresh = () => { setLoading(true); setAttempt((value) => value + 1); };
    window.addEventListener("rms-schedule-changed", refresh);
    return () => window.removeEventListener("rms-schedule-changed", refresh);
  }, []);

  const visible = rows.filter((entry) => !kind || entry.kind === kind);
  const start = new Date(day + "T00:00:00");
  const end = new Date(start); end.setDate(end.getDate() + 1);
  const entries = visible.filter((entry) => new Date(entry.startsAt) < end && new Date(entry.endsAt) > start);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (month.getDay() + 6) % 7;
  const edit = editing && editing !== "new" ? editing : null;

  function navigate(direction: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonth(next); setDay(dayKey(next)); setLoading(true); setEditing(null);
  }
  async function save(data: object, id?: string) {
    setBusy(true); setError("");
    try {
      await apiRequest("reception/schedule" + (id ? "/" + id : ""), id ? "PATCH" : "POST", data);
      setEditing(null);
      window.dispatchEvent(new Event("rms-schedule-changed"));
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  return <div className="reception-calendar">
    <div className="reception-calendar-toolbar">
      <Button variant="ghost" size="icon" aria-label="Mês anterior" disabled={busy} onClick={() => navigate(-1)}><ChevronLeft /></Button>
      <h3>{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h3>
      <Button variant="ghost" size="icon" aria-label="Próximo mês" disabled={busy} onClick={() => navigate(1)}><ChevronRight /></Button>
      <Button variant="ghost" size="icon" aria-label="Atualizar calendário" disabled={loading || busy} onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}><RefreshCw className={loading ? "animate-spin" : ""} /></Button>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="reception-calendar-grid" aria-label="Dias do mês">
      {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((label) => <span key={label}>{label}</span>)}
      {Array.from({ length: offset }, (_, index) => <span key={"empty" + index} />)}
      {Array.from({ length: days }, (_, index) => {
        const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
        const key = dayKey(date); const next = new Date(date); next.setDate(next.getDate() + 1);
        const count = visible.filter((entry) => entry.status !== "CANCELED" && new Date(entry.startsAt) < next && new Date(entry.endsAt) > date).length;
        return <button type="button" key={key} aria-pressed={day === key} aria-label={date.toLocaleDateString("pt-BR") + (count ? " · " + count + " registro(s)" : "")} onClick={() => { setDay(key); setEditing(null); }}>{index + 1}{count > 0 && <i aria-hidden="true" />}</button>;
      })}
    </div>
    <div className="reception-calendar-day"><h3>{start.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</h3><Button variant="ghost" disabled={busy} onClick={() => setEditing("new")}><Plus />{kind === "RESERVATION" ? "Nova reserva" : kind === "APPOINTMENT" ? "Novo compromisso operacional" : kind === "EVENT" ? "Novo evento" : "Novo registro"}</Button></div>
    {!loading && entries.length === 0 && <p className="reception-empty">Nenhum registro neste dia.</p>}
    {entries.map((entry) => <button type="button" className="reception-calendar-entry" key={entry.id} disabled={busy} onClick={() => setEditing(entry)}>
      <span><strong>{entry.title}</strong><small>{kinds[entry.kind]} · {statuses[entry.status]}{entry.guestCount ? " · " + entry.guestCount + " pessoa(s)" : ""}{entry.tableCount ? ` · ${entry.tableCount} mesa(s)` : ""}{entry.sectors.length ? ` · ${entry.sectors.join(", ")}` : ""}{entry.reservedTables.length ? ` · ${entry.reservedTables.map((table) => table.name).join(", ")}` : ""}</small></span>
      <span className="reception-entry-period" aria-label={`Início e término: ${entryPeriod(entry.startsAt, entry.endsAt)}`}>{entryPeriod(entry.startsAt, entry.endsAt)}</span>
    </button>)}
    {editing && <form ref={editor} key={edit?.id ?? "new-" + day} className="reception-form reception-calendar-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const payload = {
        kind: form.get("kind"), status: form.get("status"), title: form.get("title"),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(), endsAt: new Date(String(form.get("endsAt"))).toISOString(),
        customerName: form.get("customerName") || undefined, customerPhone: form.get("customerPhone") || undefined,
        guestCount: form.get("guestCount") ? Number(form.get("guestCount")) : undefined,
        tableIds: form.getAll("tableIds"), sectors: form.getAll("sectors"),
        tableCount: form.get("tableCount") ? Number(form.get("tableCount")) : undefined, notes: form.get("notes"),
        ...(edit && { expectedUpdatedAt: edit.updatedAt }),
      };
      void save(payload, edit?.id);
    }}>
      <div className="reception-calendar-day"><h3>{edit ? "Editar registro" : "Novo registro"}</h3><Button type="button" variant="ghost" size="icon" aria-label="Fechar formulário" disabled={busy} onClick={() => setEditing(null)}><X /></Button></div>
      <fieldset disabled={busy}>
        <ScheduleSpaceFields entry={edit} initialKind={kind} tables={tables} />
        <label>Título<input name="title" defaultValue={edit?.title} required minLength={2} maxLength={120} /></label>
        <div className="reception-form-columns"><label>Início<input type="datetime-local" name="startsAt" required defaultValue={edit ? localInput(edit.startsAt) : day + "T18:00"} /></label><label>Fim<input type="datetime-local" name="endsAt" required defaultValue={edit ? localInput(edit.endsAt) : day + "T20:00"} /></label></div>
        <label>Cliente<input name="customerName" defaultValue={edit?.customerName ?? ""} maxLength={100} placeholder="Obrigatório para reservas" /></label>
        <label>Telefone<input name="customerPhone" type="tel" defaultValue={edit?.customerPhone ?? ""} maxLength={25} placeholder="Com DDD · obrigatório para reservas" /></label>
        <label>Pessoas<input name="guestCount" type="number" min={1} max={10000} defaultValue={edit?.guestCount ?? ""} /></label>
        <label>Situação<select name="status" defaultValue={edit?.status ?? "PLANNED"}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Observações<textarea name="notes" maxLength={2000} defaultValue={edit?.notes ?? ""} /></label>
        <Button type="submit">Salvar</Button>
        {edit && edit.status !== "CANCELED" && <Button type="button" variant="ghost" onClick={() => void save({ kind: edit.kind, status: "CANCELED", title: edit.title, startsAt: edit.startsAt, endsAt: edit.endsAt, customerName: edit.customerName || undefined, customerPhone: edit.customerPhone || undefined, guestCount: edit.guestCount ?? undefined, tableIds: edit.reservedTables.map((table) => table.id), sectors: edit.sectors, tableCount: edit.tableCount ?? undefined, notes: edit.notes ?? "", expectedUpdatedAt: edit.updatedAt }, edit.id)}>Cancelar registro</Button>}
      </fieldset>
    </form>}
  </div>;
}
