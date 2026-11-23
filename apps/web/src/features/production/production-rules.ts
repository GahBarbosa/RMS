export type ProductionItem = {
  id: string; orderId: string; status: 'PENDING' | 'PREPARING' | 'READY'; station: 'BAR' | 'KITCHEN';
  name: string; table: string; tab: string; quantity: number; createdAt: string;
  variant: string | null; container: string | null; notes: string | null;
  ingredients: { action: 'ADD' | 'REMOVE'; name: string; quantity: number | null }[];
  modifiers: string[];
  completedAt?: string | null; canceledAt?: string | null; cancellationReason?: string | null; image?: string;
};
export function groupProduction<T extends Pick<ProductionItem, 'id' | 'orderId' | 'table' | 'createdAt'>>(items: T[]) {
  const orders = new Map<string, { id: string; table: string; createdAt: string; items: T[] }>();
  for (const item of items) {
    // Never merge different batches or infer identity from the table number/time.
    const key = item.orderId || item.id;
    const group = orders.get(key);
    if (group) group.items.push(item);
    else orders.set(key, { id: key, table: item.table, createdAt: item.createdAt, items: [item] });
  }
  return [...orders.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export function productionState(source: Pick<ProductionItem, 'status' | 'canceledAt'>[]) {
  const items = source.filter((item) => !item.canceledAt);
  if (!items.length && source.length) return 'CANCELED';
  if (items.length && items.every((item) => item.status === 'READY')) return 'READY';
  if (items.some((item) => item.status !== 'PENDING')) return 'PREPARING';
  return 'PENDING';
}
export function productionSelection(items: ProductionItem[], readyIds?: readonly string[]) {
  const next = productionState(items) === 'PENDING' ? 'PREPARING' : 'READY';
  return { items: items.filter((item) => !item.canceledAt).map((item) => ({ id: item.id, expectedStatus: item.status, status: readyIds ? (readyIds.includes(item.id) ? 'READY' : 'PREPARING') : next })) };
}

export function productionAlerts(previous: ProductionItem[] | null, current: ProductionItem[]) {
  if (previous === null) return { newOrder: false, cancellation: false };
  const orders = new Set(previous.map((item) => item.orderId));
  const canceled = new Set(previous.filter((item) => item.canceledAt).map((item) => item.id));
  return {
    newOrder: current.some((item) => !item.canceledAt && !orders.has(item.orderId)),
    cancellation: current.some((item) => item.canceledAt && !canceled.has(item.id)),
  };
}
