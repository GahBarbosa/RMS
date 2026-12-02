import { products, tables } from "./seed-catalog.ts";
import { id, now, statement, type LocalState } from "./local-model.ts";
import { createOrder } from "./local-orders.ts";
export const demoEmployees: LocalState["employees"] = [
  {
    id: "d0000000-0000-4000-8000-000000000001",
    name: "Marina Demo",
    username: "demo.gerente",
    roles: ["MANAGER"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000002",
    name: "Lucas Demo",
    username: "demo.caixa",
    roles: ["CASHIER"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000003",
    name: "Ana Demo",
    username: "demo.portaria",
    roles: ["RECEPTION"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000004",
    name: "Gabriel Demo",
    username: "demo.garcom",
    roles: ["WAITER"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000005",
    name: "Pedro Demo",
    username: "demo.bar",
    roles: ["BAR"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000006",
    name: "Beatriz Demo",
    username: "demo.cozinha",
    roles: ["KITCHEN"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000007",
    name: "Rafael Demo",
    username: "demo.estoque",
    roles: ["STOCK"],
  },
];
const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
export function createLocalSeed(): LocalState {
  const s: LocalState = {
    version: 1,
    revision: 0,
    employeeId: demoEmployees[3].id,
    employees: structuredClone(demoEmployees),
    categories: [],
    products: [],
    ingredients: [],
    containers: [
      { id: "americano", name: "Copo americano" },
      { id: "tulip", name: "Tulipa" },
      { id: "goblet", name: "Taça" },
    ],
    modifierGroups: [],
    tables: tables.map((t) => ({
      id: t.id,
      name: t.name,
      sector: t.sector,
      occupancy: "FREE",
      availableAt: null,
    })),
    tabs: [],
    sessions: [],
    items: [],
    receipts: [],
    closings: [],
    customers: [],
    drawers: [],
    shifts: [],
    stock: [],
    schedule: [],
    requests: {},
  };
  for (const p of products) {
    const categoryId = slug(p.category);
    if (!s.categories.some((c) => c.id === categoryId))
      s.categories.push({ id: categoryId, name: p.category });
    for (const name of p.removableIngredients)
      if (!s.ingredients.some((i) => i.id === slug(name)))
        s.ingredients.push({ id: slug(name), name, active: true });
    const groups = p.modifierGroups.map((g) => ({
      ...g,
      options: g.options.map((o) => ({
        id: o.id,
        name: o.name,
        priceDeltaInCents: o.priceDelta * 100,
      })),
    }));
    for (const g of groups)
      if (!s.modifierGroups.some((r) => r.id === g.id))
        s.modifierGroups.push(g);
    s.products.push({
      id: p.id,
      name: p.name,
      description: p.description,
      image: p.image,
      categoryId,
      priceInCents: p.price * 100,
      active: true,
      station: p.category === "Bebidas" ? "BAR" : "KITCHEN",
      variants: [],
      containers: p.id === "beer-01" ? structuredClone(s.containers) : [],
      ingredients: p.removableIngredients.map((name) => ({
        ingredientId: slug(name),
        standard: true,
        removable: true,
        addonInCents: null,
      })),
      modifierGroups: groups,
    });
  }
  s.ingredients.push({ id: "queijo", name: "Queijo", active: true });
  s.products[0].ingredients.push({
    ingredientId: "queijo",
    standard: false,
    removable: false,
    addonInCents: 400,
  });
  for (let i = 0; i < 5; i++) {
    if (i < 3)
      s.customers.push({
        id: id(),
        name: `Cliente Demonstração ${String.fromCharCode(65 + i)}`,
        phone: `1190000000${i + 1}`,
        createdAt: now(),
      });
    const c = s.customers[i < 3 ? i : i === 3 ? 0 : 2];
    s.tabs.push({
      id: id(),
      number: String(101 + i),
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      openedAt: i < 3 ? now() : new Date(Date.now() - 5400000).toISOString(),
      closedAt: null,
      sessionId: null,
    });
  }
  createOrder(s, {
    tableId: "table-01",
    tabs: [
      {
        number: "101",
        items: [
          {
            productId: "burger-01",
            quantity: 1,
            requestedBy: "101",
            participants: ["101"],
            modifiers: [{ groupId: "meat-point", optionId: "medium" }],
            ingredients: [],
          },
        ],
      },
      {
        number: "102",
        items: [
          {
            productId: "beer-01",
            quantity: 2,
            containerId: "americano",
            requestedBy: "102",
            participants: ["102"],
            modifiers: [],
            ingredients: [],
          },
        ],
      },
    ],
  });
  for (const [number, productId, credit] of [
    ["104", "brownie-01", false],
    ["105", "burger-01", true],
  ] as const) {
    const tab = s.tabs.find((t) => t.number === number)!;
    createOrder(s, {
      tableId: "table-02",
      tabs: [
        {
          number,
          items: [
            {
              productId,
              quantity: 1,
              requestedBy: number,
              participants: [number],
              modifiers:
                productId === "burger-01"
                  ? [{ groupId: "meat-point", optionId: "medium" }]
                  : [],
              ingredients: [],
            },
          ],
        },
      ],
    });
    const paidAt = new Date(Date.now() - 1200000).toISOString(),
      account = statement(s, tab);
    const receipt = {
      tabId: tab.id,
      amountInCents: account.amountInCents,
      method: "PIX" as const,
      createdAt: paidAt,
      employee: { name: demoEmployees[1].name },
      shiftId: null,
    };
    if (!credit) s.receipts.push(receipt);
    s.closings.push({
      id: id(),
      tabId: tab.id,
      number,
      customerId: tab.customerId,
      customerName: tab.customerName,
      customerPhone: tab.customerPhone,
      openedAt: tab.openedAt,
      paidAt,
      amountInCents: account.amountInCents,
      method: "PIX",
      tableName: "02",
      employee: { name: demoEmployees[1].name },
      itemsSnapshot: account.items,
      payments: credit ? [] : [receipt],
      debt: credit
        ? {
            id: id(),
            amountInCents: account.amountInCents,
            paidInCents: 0,
            receipts: [],
          }
        : null,
      reactivated: false,
    });
    tab.closedAt = paidAt;
    const session = s.sessions.find((a) => a.id === tab.sessionId)!;
    session.closedAt = paidAt;
    for (const item of s.items.filter((i) => i.sessionId === session.id)) {
      item.productionStatus = "READY";
      item.completedAt = paidAt;
    }
  }
  s.tables[1].occupancy = "FREE";
  for (let i = 0; i < 2; i++)
    s.drawers.push({
      id: id(),
      name: `Gaveta demonstração ${i + 1}`,
      active: true,
      balanceInCents: i ? 0 : 10000,
      adjustments: [],
    });
  s.shifts.push({
    id: id(),
    employeeId: demoEmployees[1].id,
    employeeName: demoEmployees[1].name,
    drawerId: s.drawers[0].id,
    drawerName: s.drawers[0].name,
    openingInCents: 10000,
    openedAt: now(),
    closedAt: null,
    expectedClosingInCents: null,
    countedClosingInCents: null,
    differenceInCents: null,
    closingNotes: null,
    received: { CASH: 0, PIX: 0, DEBIT: 0, CREDIT: 0 },
    suppliesInCents: 0,
    withdrawalsInCents: 0,
    adjustmentsInCents: 0,
    expectedCashInCents: 10000,
    adjustments: [],
    movements: [],
  });
  for (const [index, name] of [
    "Carne bovina",
    "Batata",
    "Refrigerante",
  ].entries())
    s.stock.push({
      id: id(),
      name,
      unit: index < 2 ? "g" : "un",
      quantity: index < 2 ? 5000 : 24,
      minimum: index < 2 ? 1000 : 6,
      movements: [],
      counts: [],
    });
  s.schedule.push({
    id: id(),
    kind: "APPOINTMENT",
    status: "PLANNED",
    title: "Reunião da equipe · demonstração",
    startsAt: now(),
    endsAt: new Date(Date.now() + 3600000).toISOString(),
    notes: "Compromisso operacional fictício.",
    tableIds: [],
    reservedTables: [],
    sectors: [],
    tableCount: null,
    updatedAt: now(),
  });
  s.employeeId = null;
  return s;
}
