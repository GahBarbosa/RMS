import type { Employee, Role } from "../identity/identity-api.ts";
import type {
  Statement,
  PaymentMethod,
  CheckoutItem,
} from "../checkout/statement-state.ts";
import type {
  CashShiftSummary,
  DrawerAdjustment,
} from "../checkout/CashShiftContext.tsx";
import type { StockItem } from "../stock/stock-store.ts";
export type {
  Employee,
  Role,
  Statement,
  PaymentMethod,
  CheckoutItem,
  CashShiftSummary,
};
export type Data = Record<string, unknown>;
export type Named = { id: string; name: string };
export type Option = Named & { priceDeltaInCents: number };
export type Group = Named & {
  minSelections: number;
  maxSelections: number;
  options: Option[];
};
export type Ingredient = Named & { active: boolean };
export type Product = Named & {
  categoryId: string;
  description: string | null;
  image: string;
  active: boolean;
  station: "BAR" | "KITCHEN";
  priceInCents: number;
  variants: Option[];
  containers: Named[];
  ingredients: {
    ingredientId: string;
    standard: boolean;
    removable: boolean;
    addonInCents: number | null;
  }[];
  modifierGroups: Group[];
};
export type Table = Named & {
  sector: string;
  occupancy: "FREE" | "OCCUPIED" | "CLEANING";
  availableAt: string | null;
};
export type Tab = {
  id: string;
  number: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  openedAt: string;
  closedAt: string | null;
  sessionId: string | null;
};
export type Session = {
  id: string;
  tableId: string;
  createdAt: string;
  closedAt: string | null;
};
export type Item = {
  id: string;
  sessionId: string;
  orderId: string;
  productId: string;
  productName: string;
  requestedById: string;
  quantity: number;
  unitPriceInCents: number;
  station: "BAR" | "KITCHEN";
  createdAt: string;
  waiterName: string;
  variant: string | null;
  container: string | null;
  modifiers: string[];
  ingredients: {
    action: "ADD" | "REMOVE";
    name: string;
    quantity: number | null;
  }[];
  notes: string | null;
  productionStatus: "PENDING" | "PREPARING" | "READY";
  completedAt: string | null;
  canceledAt: string | null;
  cancellationReason: string | null;
  participants: { tabId: string; amountInCents: number }[];
};
export type Receipt = {
  amountInCents: number;
  method: PaymentMethod;
  createdAt: string;
  employee: { name: string };
  tabId: string;
  shiftId: string | null;
};
export type Closing = {
  id: string;
  tabId: string;
  number: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  openedAt: string;
  paidAt: string;
  amountInCents: number;
  method: PaymentMethod;
  tableName: string | null;
  employee: { name: string };
  itemsSnapshot: CheckoutItem[];
  payments: Receipt[];
  debt: {
    id: string;
    amountInCents: number;
    paidInCents: number;
    receipts: Receipt[];
  } | null;
  reactivated: boolean;
};
export type Drawer = Named & {
  active: boolean;
  balanceInCents: number;
  adjustments: DrawerAdjustment[];
};
export type Shift = CashShiftSummary & { employeeId: string };
export type LocalState = {
  version: 1;
  revision: number;
  employeeId: string | null;
  employees: Employee[];
  categories: Named[];
  products: Product[];
  ingredients: Ingredient[];
  containers: Named[];
  modifierGroups: Group[];
  tables: Table[];
  tabs: Tab[];
  sessions: Session[];
  items: Item[];
  receipts: Receipt[];
  closings: Closing[];
  customers: (Named & { phone: string; createdAt: string })[];
  drawers: Drawer[];
  shifts: Shift[];
  stock: StockItem[];
  schedule: Data[];
  requests: Record<string, { signature: string; result: unknown }>;
};
export class DemoError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export function fail(message: string, status = 400): never {
  throw new DemoError(message, status);
}
export const id = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const record = (v: unknown): Data =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Data)
    : fail("Dados inválidos.");
export const list = (v: unknown): unknown[] =>
  Array.isArray(v) ? v : fail("Informe uma lista válida.");
export const str = (v: unknown, label = "Campo", min = 1): string =>
  typeof v === "string" && v.trim().length >= min
    ? v.trim()
    : fail(`${label} inválido.`);
export function integer(v: unknown, label = "Valor", min = 0): number {
  return typeof v === "number" &&
    Number.isSafeInteger(v) &&
    v >= min &&
    v <= 2147483647
    ? v
    : fail(`${label} inválido.`);
}
export function find<T extends { id: string }>(rows: T[], value: string): T {
  return (
    rows.find((r) => r.id === value) ?? fail("Registro não encontrado.", 404)
  );
}
export const employee = (s: LocalState) =>
  s.employees.find((e) => e.id === s.employeeId) ??
  fail("Selecione um perfil para continuar.", 401);
export function access(s: LocalState, roles: Role[]) {
  const e = employee(s);
  if (!e.roles.includes("MANAGER") && !roles.some((r) => e.roles.includes(r)))
    fail("Seu perfil não pode realizar esta ação.", 403);
  return e;
}
export const openTab = (s: LocalState, number: string) =>
  s.tabs.find((t) => t.number === number && !t.closedAt) ??
  fail("Comanda não está aberta na portaria.", 404);
export function tableStatus(s: LocalState, t: Table) {
  if (
    s.tabs.some(
      (tab) =>
        !tab.closedAt &&
        tab.sessionId &&
        s.sessions.some((a) => a.id === tab.sessionId && a.tableId === t.id),
    )
  )
    return "OCCUPIED";
  return t.occupancy === "CLEANING" &&
    t.availableAt &&
    Date.parse(t.availableAt) <= Date.now()
    ? "FREE"
    : t.occupancy;
}
export function statement(s: LocalState, tab: Tab): Statement {
  const session = s.sessions.find((a) => a.id === tab.sessionId);
  const items = s.items
    .filter(
      (i) => !i.canceledAt && i.participants.some((p) => p.tabId === tab.id),
    )
    .map((i) => ({
      id: i.id,
      productName: i.productName,
      quantity: i.quantity,
      amountInCents: i.participants.find((p) => p.tabId === tab.id)!
        .amountInCents,
      waiterName: i.waiterName,
      orderedAt: i.createdAt,
      participants: i.participants.map((p) => find(s.tabs, p.tabId).number),
    }));
  const payments = s.receipts.filter((p) => p.tabId === tab.id);
  const amountInCents = items.reduce((sum, i) => sum + i.amountInCents, 0),
    paidInCents = payments.reduce((sum, p) => sum + p.amountInCents, 0);
  return {
    number: tab.number,
    customerId: tab.customerId,
    customerName: tab.customerName,
    customerPhone: tab.customerPhone,
    table: session ? find(s.tables, session.tableId).name : undefined,
    openedAt: tab.openedAt,
    amountInCents,
    paidInCents,
    remainingInCents: amountInCents - paidInCents,
    payments,
    items,
  };
}
export function releaseSession(
  s: LocalState,
  sessionId: string | null,
  ms = 300000,
) {
  if (
    !sessionId ||
    s.tabs.some((t) => t.sessionId === sessionId && !t.closedAt)
  )
    return;
  const a = find(s.sessions, sessionId);
  a.closedAt = now();
  Object.assign(find(s.tables, a.tableId), {
    occupancy: "CLEANING",
    availableAt: new Date(Date.now() + ms).toISOString(),
  });
}
export function available(s: LocalState, p: Product) {
  return (
    p.active &&
    !p.ingredients.some(
      (link) => link.standard && !find(s.ingredients, link.ingredientId).active,
    )
  );
}
export const paymentMethod = (v: unknown): PaymentMethod =>
  ["CASH", "PIX", "DEBIT", "CREDIT"].includes(String(v))
    ? (v as PaymentMethod)
    : fail("Forma de pagamento inválida.");
