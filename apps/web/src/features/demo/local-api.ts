import {
  access,
  available,
  employee,
  fail,
  find,
  openTab,
  record,
  type LocalState,
} from "./local-model.ts";
import {
  catalogRows,
  createOrder,
  production,
  productionAction,
  tableAction,
  tableRows,
} from "./local-orders.ts";
import { cashDrawers, cashShifts, checkout } from "./local-finance.ts";
import { tools } from "./local-tools.ts";
export function dispatchLocal(
  s: LocalState,
  path: string,
  method = "GET",
  payload?: object,
): unknown {
  const url = new URL(path.replace(/^\//, ""), "http://rms.local/"),
    parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent),
    b = record(payload ?? {});
  if (parts[0] === "identity")
    return tools(s, parts, method, b, url.searchParams);
  employee(s);
  if (parts[0] === "catalog") return catalogRows(s);
  if (parts[0] === "tables")
    return parts[1]
      ? tableAction(s, parts[1], parts[2], method, b)
      : tableRows(s);
  if (parts[0] === "open-tabs") {
    access(s, ["WAITER"]);
    return parts[1] ? openTab(s, parts[1]) : s.tabs.filter((t) => !t.closedAt);
  }
  if (parts[0] === "service-sessions") return createOrder(s, b);
  if (parts[0] === "checkout" && parts[1] === "availability") {
    access(s, ["CASHIER"]);
    if (method !== "GET") {
      const rows =
        parts[2] === "products"
          ? s.products
          : parts[2] === "ingredients"
            ? s.ingredients
            : fail("Cadastro inválido.");
      if (typeof b.active !== "boolean") fail("Situação inválida.");
      find(rows, parts[3]).active = b.active;
      return null;
    }
    return {
      products: s.products.map((p) => ({
        id: p.id,
        name: p.name,
        active: p.active,
        available: available(s, p),
        blockedBy: p.ingredients
          .filter(
            (link) =>
              link.standard && !find(s.ingredients, link.ingredientId).active,
          )
          .map((link) => find(s.ingredients, link.ingredientId).name),
      })),
      ingredients: s.ingredients.map((i) => ({
        ...i,
        productCount: s.products.filter((p) =>
          p.ingredients.some((link) => link.ingredientId === i.id),
        ).length,
      })),
    };
  }
  if (parts[0] === "checkout")
    return checkout(s, parts.slice(1), method, b, url.searchParams);
  if (parts[0] === "cash-shifts")
    return cashShifts(s, parts.slice(1), method, b);
  if (parts[0] === "cash-drawers")
    return cashDrawers(s, parts.slice(1), method, b);
  if (
    parts[0] === "operations" &&
    ["bar", "kitchen", "waiter"].includes(parts[1])
  )
    return method === "GET"
      ? production(s, parts[1])
      : productionAction(s, parts[1], parts.slice(2), b);
  return tools(s, parts, method, b, url.searchParams);
}
