export const paymentCleaningMs = 5 * 60 * 1000;
export const transferCleaningMs = 2 * 60 * 1000;
export function effectiveTableStatus(table: { occupancy?: string; availableAt?: Date | null }, hasActiveSession = false, now = Date.now()): 'FREE' | 'OCCUPIED' | 'CLEANING' {
  if (hasActiveSession) return 'OCCUPIED';
  if (table.occupancy === 'CLEANING') return table.availableAt && table.availableAt.getTime() <= now ? 'FREE' : 'CLEANING';
  return table.occupancy === 'OCCUPIED' ? 'OCCUPIED' : 'FREE';
}
export function tableCleaningData(duration: number, now = Date.now()) {
  return { occupancy: 'CLEANING' as const, availableAt: new Date(now + duration) };
}
