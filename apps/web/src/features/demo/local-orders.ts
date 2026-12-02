import {
  access,
  available,
  employee,
  fail,
  find,
  id,
  integer,
  list,
  now,
  openTab,
  record,
  str,
  tableStatus,
  type Data,
  type Item,
  type LocalState,
} from "./local-model.ts";

export function tableRows(s: LocalState) {
  return s.tables.map((t) => ({
    id: t.id,
    name: t.name,
    sector: t.sector,
    status: tableStatus(s, t),
    availableAt: t.availableAt,
    tabNumbers: s.tabs
      .filter(
        (tab) =>
          !tab.closedAt &&
          tab.sessionId &&
          s.sessions.some((a) => a.id === tab.sessionId && a.tableId === t.id),
      )
      .map((tab) => tab.number),
  }));
}
export function catalogRows(s: LocalState) {
  return s.products
    .filter((p) => available(s, p))
    .map((p) => ({
      ...p,
      category: find(s.categories, p.categoryId),
      ingredients: p.ingredients.map((link) => ({
        ...link,
        ingredient: find(s.ingredients, link.ingredientId),
      })),
      modifierGroups: p.modifierGroups.map((g) => find(s.modifierGroups, g.id)),
    }));
}
function priced(
  s: LocalState,
  b: Data,
  sessionId: string,
  orderId: string,
): Item {
  const p = find(s.products, str(b.productId));
  if (!available(s, p)) fail("Produto indisponível.");
  const quantity = integer(b.quantity, "Quantidade", 1);
  const requester = openTab(s, str(b.requestedBy));
  const participants = list(b.participants).map((n) => openTab(s, str(n)));
  if (
    !participants.length ||
    new Set(participants.map((t) => t.id)).size !== participants.length ||
    !participants.some((t) => t.id === requester.id)
  )
    fail("Participantes inválidos.");
  if (participants.some((t) => t.sessionId !== sessionId))
    fail("Participantes devem estar no mesmo atendimento.");
  const variant = b.variantId ? find(p.variants, str(b.variantId)) : null;
  const container = b.containerId
    ? find(p.containers, str(b.containerId))
    : null;
  if ((p.variants.length && !variant) || (p.containers.length && !container))
    fail("Escolha variação e recipiente permitidos.");
  let unitPriceInCents = p.priceInCents + (variant?.priceDeltaInCents ?? 0);
  const mods = list(b.modifiers ?? []).map(record);
  if (
    new Set(mods.map((m) => m.groupId + ":" + m.optionId)).size !== mods.length
  )
    fail("Modificador duplicado.");
  const modifiers = mods.map((m) => {
    const g = find(p.modifierGroups, str(m.groupId));
    const option = find(find(s.modifierGroups, g.id).options, str(m.optionId));
    unitPriceInCents += option.priceDeltaInCents;
    return option.name;
  });
  for (const link of p.modifierGroups) {
    const g = find(s.modifierGroups, link.id),
      n = mods.filter((m) => m.groupId === g.id).length;
    if (n < g.minSelections || n > g.maxSelections)
      fail(`Confira as opções de ${g.name}.`);
  }
  const ingredientEntries = list(b.ingredients ?? []).map(record);
  if (
    new Set(ingredientEntries.map((i) => i.ingredientId)).size !==
    ingredientEntries.length
  )
    fail("Ingrediente duplicado.");
  const ingredients = ingredientEntries.map((i) => {
    const link =
      p.ingredients.find((l) => l.ingredientId === i.ingredientId) ??
      fail("Ingrediente não permitido.");
    const ingredient = find(s.ingredients, link.ingredientId);
    if (i.action === "REMOVE") {
      if (!link.standard || !link.removable) fail("Ingrediente não removível.");
      return {
        action: "REMOVE" as const,
        name: ingredient.name,
        quantity: null,
      };
    }
    if (i.action !== "ADD" || link.addonInCents === null || !ingredient.active)
      fail("Adicional indisponível.");
    const amount = integer(i.quantity, "Quantidade do adicional", 1);
    unitPriceInCents += amount * link.addonInCents;
    return { action: "ADD" as const, name: ingredient.name, quantity: amount };
  });
  integer(unitPriceInCents * quantity, "Total");
  const allocations = b.allocations
    ? list(b.allocations).map((n) => integer(n, "Quantidade", 1))
    : [quantity];
  if (allocations.reduce((sum, n) => sum + n, 0) !== quantity)
    fail("Divisão inconsistente.");
  const shares = participants.map(() => 0);
  for (const n of allocations) {
    const total = unitPriceInCents * n;
    participants.forEach((_, index) => {
      shares[index] +=
        Math.floor(total / participants.length) +
        (index < total % participants.length ? 1 : 0);
    });
  }
  return {
    id: id(),
    sessionId,
    orderId,
    productId: p.id,
    productName: p.name,
    requestedById: requester.id,
    quantity,
    unitPriceInCents,
    station: p.station,
    createdAt: now(),
    waiterName: employee(s).name,
    variant: variant?.name ?? null,
    container: container?.name ?? null,
    modifiers,
    ingredients,
    notes: typeof b.notes === "string" ? b.notes.trim() : null,
    productionStatus: "PENDING",
    completedAt: null,
    canceledAt: null,
    cancellationReason: null,
    participants: participants.map((t, index) => ({
      tabId: t.id,
      amountInCents: shares[index],
    })),
  };
}
export function createOrder(s: LocalState, body: Data) {
  access(s, ["WAITER"]);
  const table = find(s.tables, str(body.tableId));
  if (tableStatus(s, table) === "CLEANING") fail("Mesa aguardando limpeza.");
  const tabs = list(body.tabs).map(record);
  if (!tabs.length || new Set(tabs.map((t) => t.number)).size !== tabs.length)
    fail("Confira as comandas.");
  const selected = tabs.map((t) => openTab(s, str(t.number)));
  for (const tab of selected)
    if (tab.sessionId && find(s.sessions, tab.sessionId).tableId !== table.id)
      fail("Comanda já vinculada a outra mesa.");
  let session = s.sessions.find((a) => a.tableId === table.id && !a.closedAt);
  if (!session) {
    session = { id: id(), tableId: table.id, createdAt: now(), closedAt: null };
    s.sessions.push(session);
  }
  for (const tab of selected) tab.sessionId = session.id;
  const orderId = id();
  const items = tabs.flatMap((tab) =>
    list(tab.items)
      .map(record)
      .map((item) => {
        if (item.requestedBy !== tab.number) fail("Solicitante inconsistente.");
        if (
          list(item.participants).some(
            (n) => !selected.some((t) => t.number === n),
          )
        )
          fail("Participante ausente do atendimento.");
        return priced(s, item, session!.id, orderId);
      }),
  );
  if (!items.length) fail("Adicione produtos antes de confirmar.");
  // Identical configurations from the same requester/financial split share one physical group.
  const groups = new Map<string, Item>();
  for (const item of items) {
    const key = JSON.stringify([
      item.productId,
      item.variant,
      item.container,
      item.requestedById,
      item.notes,
      [...item.modifiers].sort(),
      [...item.ingredients].sort((a, b) => a.name.localeCompare(b.name)),
      item.participants.map((p) => p.tabId),
    ]);
    const existing = groups.get(key);
    if (!existing) groups.set(key, item);
    else {
      existing.quantity += item.quantity;
      integer(existing.quantity * existing.unitPriceInCents, "Total");
      item.participants.forEach((p, i) => {
        existing.participants[i].amountInCents += p.amountInCents;
      });
    }
  }
  s.items.push(...groups.values());
  table.occupancy = "OCCUPIED";
  table.availableAt = null;
  return {
    id: session.id,
    status: "OPEN",
    tableId: table.id,
    createdAt: session.createdAt,
    tabs: selected.map((t) => ({ id: t.id, number: t.number })),
  };
}
export function tableAction(
  s: LocalState,
  tableId: string,
  kind: string,
  method: string,
  body: Data,
): unknown {
  access(s, ["WAITER", "RECEPTION"]);
  const table = find(s.tables, tableId);
  const session = s.sessions.find((a) => a.tableId === table.id && !a.closedAt);
  const tabs = s.tabs.filter((t) => t.sessionId === session?.id && !t.closedAt);
  if (kind === "status") {
    access(s, ["WAITER"]);
    if (!["FREE", "OCCUPIED"].includes(String(body.status)))
      fail("Estado inválido.");
    if (body.status === "FREE" && tabs.length)
      fail("Finalize ou transfira as comandas antes de liberar.");
    table.occupancy = body.status as "FREE" | "OCCUPIED";
    table.availableAt = null;
    return { status: table.occupancy };
  }
  if (method === "GET") {
    if (!session || !tabs.length) return null;
    const rows = s.items.filter(
      (i) =>
        i.sessionId === session.id &&
        !i.canceledAt &&
        i.participants.some((p) => tabs.some((t) => t.id === p.tabId)),
    );
    return {
      id: session.id,
      tabs: tabs.map((t) => ({
        number: t.number,
        customerName: t.customerName,
        customerPhone: t.customerPhone,
        payment: null,
      })),
      orders: [...new Set(rows.map((i) => i.orderId))].map((orderId) => ({
        id: orderId,
        createdAt: rows.find((i) => i.orderId === orderId)!.createdAt,
        items: rows
          .filter((i) => i.orderId === orderId)
          .map((i) => ({
            ...i,
            participants: i.participants
              .filter((p) => tabs.some((t) => t.id === p.tabId))
              .map((p) => ({
                amountInCents: p.amountInCents,
                tab: { number: find(s.tabs, p.tabId).number },
              })),
          })),
      })),
    };
  }
  access(s, ["WAITER"]);
  if (!session || body.sessionId !== session.id)
    fail("Atendimento alterado. Atualize.");
  const target = find(s.tables, str(body.targetId));
  if (target.id === table.id || tableStatus(s, target) !== "FREE")
    fail("Escolha uma mesa disponível.");
  session.tableId = target.id;
  target.occupancy = "OCCUPIED";
  target.availableAt = null;
  table.occupancy = "CLEANING";
  table.availableAt = new Date(Date.now() + 120000).toISOString();
  return { tableId: target.id };
}
export function production(s: LocalState, station: string) {
  access(
    s,
    station === "bar"
      ? ["BAR"]
      : station === "kitchen"
        ? ["KITCHEN"]
        : ["WAITER"],
  );
  return s.items
    .filter((i) =>
      station === "waiter"
        ? !i.canceledAt && i.productionStatus !== "READY"
        : i.station === (station === "bar" ? "BAR" : "KITCHEN") &&
          (i.canceledAt
            ? Date.parse(i.canceledAt) > Date.now() - 3600000
            : !(
                i.productionStatus === "READY" &&
                find(s.sessions, i.sessionId).closedAt
              )),
    )
    .map((i) => ({
      ...i,
      status: i.productionStatus,
      name: i.productName,
      table: find(s.tables, find(s.sessions, i.sessionId).tableId).name,
      tab: find(s.tabs, i.requestedById).number,
      image: find(s.products, i.productId).image,
    }));
}
export function productionAction(
  s: LocalState,
  station: string,
  parts: string[],
  body: Data,
) {
  access(s, station === "bar" ? ["BAR"] : ["KITCHEN"]);
  const stationName = station === "bar" ? "BAR" : "KITCHEN";
  const orderId = parts[0] === "orders" ? parts[1] : null;
  const changes = orderId
    ? list(body.items).map(record)
    : [
        {
          id: parts[0],
          expectedStatus: body.expectedStatus,
          status:
            parts[1] === "start"
              ? "PREPARING"
              : parts[1] === "reopen"
                ? "PREPARING"
                : "READY",
        },
      ];
  const items = changes.map((change) => {
    const item = find(s.items, str(change.id));
    if (
      item.station !== stationName ||
      (orderId && item.orderId !== orderId) ||
      item.canceledAt ||
      (change.expectedStatus && item.productionStatus !== change.expectedStatus)
    )
      fail("Pedido alterado. Atualize.");
    if (!["PREPARING", "READY"].includes(String(change.status)))
      fail("Estado de preparo inválido.");
    return { item, status: change.status as "PREPARING" | "READY" };
  });
  for (const { item, status } of items) {
    item.productionStatus = status;
    item.completedAt = status === "READY" ? now() : null;
  }
  return { updated: items.length };
}
