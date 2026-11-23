import type { Role } from "./identity-api";

export const areas = [
  { role: "CASHIER", path: "caixa", description: "Consulte o consumo, registre pagamentos e feche comandas." },
  { role: "RECEPTION", path: "portaria", description: "Abra comandas e consulte as mesas vinculadas." },
  { role: "WAITER", path: "garcom", description: "Lance pedidos e acompanhe o preparo." },
  { role: "BAR", path: "bar", description: "Veja a fila de bebidas e conclua itens do bar." },
  { role: "KITCHEN", path: "cozinha", description: "Acompanhe a fila de preparo dos alimentos." },
  { role: "STOCK", path: "estoque", description: "Consulte saldos e registre entradas e saídas." },
] as const satisfies ReadonlyArray<{ role: Role; path: string; description: string }>;

export function landingPath(roles: readonly Role[]) {
  const [role] = roles;
  if (roles.length === 1 && role !== "MANAGER") {
    const area = areas.find((entry) => entry.role === role);
    if (area) return `/operacao/${area.path}`;
  }
  return "/operacao";
}
