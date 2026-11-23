import { BadRequestException, ConflictException } from '@nestjs/common';

type Table = { id: string; sector: string };
export type SpaceSelection = { kind: string; tableId?: string | null; tableIds?: string[]; sectors?: string[]; tableCount?: number | null };
export type SpaceBooking = SpaceSelection & { startsAt: Date; endsAt: Date; reservedTables?: Table[] };
export function selectSpaces(dto: SpaceSelection, tables: Table[]) {
  const tableIds = dto.tableIds ?? (dto.tableId ? [dto.tableId] : []);
  const sectors = dto.sectors ?? [];
  if (tableIds.some((id) => !tables.some((table) => table.id === id))) throw new BadRequestException('Mesa não encontrada.');
  if (sectors.some((sector) => !tables.some((table) => table.sector === sector))) throw new BadRequestException('Ambiente não encontrado.');
  if (dto.kind === 'EVENT') {
    if (!sectors.length || tableIds.length || dto.tableCount) throw new BadRequestException('Evento exige setores reservados, sem seleção individual de mesas.');
    return { tableIds: [], sectors, tableCount: null };
  }
  if (dto.kind === 'APPOINTMENT') {
    if (tableIds.length || sectors.length || dto.tableCount) throw new BadRequestException('Agendamento não reserva mesas ou setores. Use reserva ou evento.');
    return { tableIds: [], sectors: [], tableCount: null };
  }
  const tableCount = dto.tableCount ?? (tableIds.length || 0);
  if (!tableCount || (tableIds.length ? tableCount !== tableIds.length || sectors.length > 0 : sectors.length !== 1)) throw new BadRequestException('Informe a quantidade de mesas e escolha as mesas específicas ou um ambiente.');
  return { tableIds, sectors, tableCount };
}
function allocations(entry: SpaceSelection, tables: Table[]) {
  const specific = new Set(entry.tableIds ?? (entry.tableId ? [entry.tableId] : []));
  return [...new Set(tables.map((table) => table.sector))].map((sector) => {
    const inventory = tables.filter((table) => table.sector === sector);
    const ids = inventory.filter((table) => specific.has(table.id)).map((table) => table.id);
    const count = entry.sectors?.includes(sector) ? (entry.kind === 'EVENT' ? inventory.length : entry.tableCount ?? 0) : ids.length;
    return { sector, ids, count, capacity: inventory.length };
  });
}
export function assertSpaceAvailability(request: SpaceBooking, existing: SpaceBooking[], tables: Table[]) {
  const overlapping = existing.filter((entry) => entry.startsAt < request.endsAt && entry.endsAt > request.startsAt);
  const boundaries = [...new Set([request.startsAt.getTime(), ...overlapping.map((entry) => Math.max(request.startsAt.getTime(), entry.startsAt.getTime()))])];
  for (const time of boundaries) {
    const active = [request, ...overlapping.filter((entry) => entry.startsAt.getTime() <= time && entry.endsAt.getTime() > time)];
    const claims = active.map((entry) => allocations({ ...entry, tableIds: entry.tableIds ?? entry.reservedTables?.map((table) => table.id) ?? (entry.tableId ? [entry.tableId] : []) }, tables));
    for (const sector of claims[0]) {
      const resources = claims.flat().filter((claim) => claim.sector === sector.sector);
      const ids = resources.flatMap((claim) => claim.ids);
      if (new Set(ids).size !== ids.length) throw new ConflictException('Uma das mesas já está reservada nesse horário.');
      if (resources.reduce((sum, claim) => sum + claim.count, 0) > sector.capacity) throw new ConflictException(`Não há mesas disponíveis no ambiente ${sector.sector} nesse horário.`);
    }
  }
}
