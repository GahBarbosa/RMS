"use client";

import { useState } from "react";
import { CalendarCheck, Check, ClipboardList, MapPin, PartyPopper, TableProperties } from "lucide-react";
import type { RestaurantTable } from "@/features/orders/types";

type Kind = "RESERVATION" | "APPOINTMENT" | "EVENT";
export type ScheduleSpaces = { kind: Kind; tableId: string | null; tableCount: number | null; sectors: string[]; reservedTables: { id: string; name: string; sector: string }[] };
const kindIcons = { RESERVATION: CalendarCheck, APPOINTMENT: ClipboardList, EVENT: PartyPopper };
const kinds: Record<Kind, string> = { RESERVATION: "Reserva", APPOINTMENT: "Compromisso operacional", EVENT: "Evento" };

export function ScheduleSpaceFields({ entry, initialKind, tables }: { entry: ScheduleSpaces | null; initialKind?: Kind; tables: RestaurantTable[] }) {
  const [kind, setKind] = useState<Kind>(entry?.kind ?? initialKind ?? "RESERVATION");
  const [mode, setMode] = useState(entry?.sectors.length ? "sector" : "tables");
  const sectors = [...new Set(tables.map((table) => table.sector))];
  const selectedIds = entry?.reservedTables.map((table) => table.id) ?? (entry?.tableId ? [entry.tableId] : []);
  return <div className="reception-space-fields">
    <fieldset className="reception-choice-group reception-segmented"><legend>Tipo</legend><div className="reception-segments">
      {(Object.keys(kinds) as Kind[]).map((value) => {
        const Icon = kindIcons[value];
        return <label key={value}><input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} /><span><Icon aria-hidden="true" /><span>{kinds[value]}</span></span></label>;
      })}
    </div></fieldset>
    {kind === "RESERVATION" && <>

      <fieldset className="reception-choice-group reception-segmented"><legend>Como reservar</legend><div className="reception-segments">
        <label><input type="radio" name="spaceMode" checked={mode === "tables"} onChange={() => setMode("tables")} /><span><TableProperties aria-hidden="true" /><span>Mesas específicas</span></span></label>
        <label><input type="radio" name="spaceMode" checked={mode === "sector"} onChange={() => setMode("sector")} /><span><MapPin aria-hidden="true" /><span>Apenas o ambiente</span></span></label>
      </div></fieldset>
      {mode === "sector" && <label>Quantidade de mesas<input name="tableCount" type="number" min={1} max={tables.length || 1} required defaultValue={entry?.tableCount ?? 1} /></label>}
      {mode === "tables" ? <fieldset className="reception-choice-group reception-table-choices"><legend>Selecione as mesas da reserva</legend>{sectors.map((sector) => <div key={sector}><p>{sector}</p>{tables.filter((table) => table.sector === sector).map((table) => <label key={table.id} className="reception-table-option"><input type="checkbox" name="tableIds" value={table.id} defaultChecked={selectedIds.includes(table.id)} /><span className="reception-table-option-face"><TableProperties aria-hidden="true" /><span>{table.name}</span><Check className="reception-table-option-check" aria-hidden="true" /></span></label>)}</div>)}</fieldset> :
        <fieldset className="reception-choice-group"><legend>Ambiente</legend>{sectors.map((sector) => <label key={sector}><input type="radio" name="sectors" value={sector} required defaultChecked={entry?.sectors.includes(sector)} />{sector}</label>)}<p>As mesas serão definidas depois. A quantidade fica reservada neste ambiente.</p></fieldset>}
    </>}
    {kind === "EVENT" && <fieldset className="reception-choice-group"><legend>Setores reservados para o evento</legend>{sectors.map((sector) => <label key={sector}><input type="checkbox" name="sectors" value={sector} defaultChecked={entry?.sectors.includes(sector)} />{sector}</label>)}<p>Todos os lugares dos setores escolhidos ficam reservados durante o evento.</p></fieldset>}
    {kind === "APPOINTMENT" && <p className="reception-space-hint">Atividade interna do restaurante, como reunião da equipe, manutenção ou visita de fornecedor. Não reserva mesas nem ambientes para clientes.</p>}
    {kind !== "APPOINTMENT" && !tables.length && <p role="status">Cadastre mesas e ambientes antes de reservar espaços.</p>}
  </div>;
}
