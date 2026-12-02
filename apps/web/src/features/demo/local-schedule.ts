import { fail, list, str, type Data, type Table } from "./local-model.ts";
export function selectDemoSpaces(b: Data, tables: Table[]) {
  const tableIds = list(b.tableIds ?? []).map((v) => str(v)),
    sectors = list(b.sectors ?? []).map((v) => str(v));
  if (
    tableIds.some((v) => !tables.some((t) => t.id === v)) ||
    sectors.some((v) => !tables.some((t) => t.sector === v))
  )
    fail("Mesa ou ambiente não encontrado.");
  if (b.kind === "EVENT") {
    if (!sectors.length || tableIds.length || b.tableCount)
      fail("Evento reserva ambientes inteiros.");
    return { tableIds, sectors, tableCount: null };
  }
  if (b.kind === "APPOINTMENT") {
    if (tableIds.length || sectors.length || b.tableCount)
      fail("Compromisso operacional não reserva mesas.");
    return { tableIds, sectors, tableCount: null };
  }
  const tableCount = b.tableCount ?? tableIds.length;
  if (
    typeof tableCount !== "number" ||
    !Number.isSafeInteger(tableCount) ||
    tableCount < 1 ||
    (tableIds.length
      ? tableCount !== tableIds.length || sectors.length > 0
      : sectors.length !== 1)
  )
    fail("Escolha mesas específicas ou um ambiente com quantidade.");
  return { tableIds, sectors, tableCount };
}
export function assertDemoSpaceAvailability(
  candidate: Data,
  existing: Data[],
  tables: Table[],
) {
  const start = Date.parse(String(candidate.startsAt)),
    end = Date.parse(String(candidate.endsAt));
  const overlap = existing.filter(
    (e) =>
      Date.parse(String(e.startsAt)) < end &&
      Date.parse(String(e.endsAt)) > start,
  );
  const boundaries = new Set([
    start,
    ...overlap.map((e) => Math.max(start, Date.parse(String(e.startsAt)))),
  ]);
  for (const time of boundaries) {
    const active = [
      candidate,
      ...overlap.filter(
        (e) =>
          Date.parse(String(e.startsAt)) <= time &&
          Date.parse(String(e.endsAt)) > time,
      ),
    ];
    for (const sector of new Set(tables.map((t) => t.sector))) {
      const inventory = tables.filter((t) => t.sector === sector);
      let count = 0;
      const ids: string[] = [];
      for (const entry of active) {
        const specific = list(entry.tableIds ?? [])
          .map(String)
          .filter((v) => inventory.some((t) => t.id === v));
        ids.push(...specific);
        count += list(entry.sectors ?? []).includes(sector)
          ? entry.kind === "EVENT"
            ? inventory.length
            : Number(entry.tableCount ?? 0)
          : specific.length;
      }
      if (new Set(ids).size !== ids.length)
        fail("Uma das mesas já possui reserva nesse período.");
      if (count > inventory.length)
        fail(`Não há mesas disponíveis para reserva no ambiente ${sector}.`);
    }
  }
}
