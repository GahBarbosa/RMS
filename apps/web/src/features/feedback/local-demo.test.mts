import assert from "node:assert/strict";
import test from "node:test";
import {
  localTransaction,
  loadLocalState,
  demoStorageKey,
} from "../demo/local-storage.ts";
import { demoHostname } from "../demo/demo-mode.ts";
import { demoEmployees } from "../demo/local-seed.ts";
import type { Statement } from "../demo/local-model.ts";
function setup() {
  const rows = new Map<string, string>();
  return {
    getItem: (k: string) => rows.get(k) ?? null,
    setItem: (k: string, v: string) => {
      rows.set(k, v);
    },
    rows,
  };
}
function fixture() {
  const storage = setup();
  const call = <T = unknown,>(path: string, method = "GET", body?: object) =>
    localTransaction(storage, path, method, body) as T;
  const login = (index: number) =>
    call("identity/demo-login", "POST", {
      employeeId: demoEmployees[index].id,
    });
  return { storage, call, login };
}
const order = (productId = "soda-01", quantity = 1) => ({
  requestId: crypto.randomUUID(),
  tableId: "table-03",
  tabs: [
    {
      number: "103",
      items: [
        {
          productId,
          quantity,
          requestedBy: "103",
          participants: ["103"],
          ingredients: [],
          modifiers: [],
        },
      ],
    },
  ],
});
test("demo é pública em hosts Vercel; localhost continua usando API", () => {
  assert.equal(demoHostname("rms-dun-nine.vercel.app"), true);
  for (const host of ["localhost", "127.0.0.1", "vercel.app.evil.test"])
    assert.equal(demoHostname(host), false);
});
test("seed cria perfis, catálogo, mesas, histórico, clientes, caixa e produção sem API", () => {
  const { call, login } = fixture();
  assert.equal(
    call<{ employees: unknown[] }>("identity/demo").employees.length,
    7,
  );
  assert.throws(() => call("tables"), /perfil/);
  login(0);
  assert.equal(call<unknown[]>("catalog").length, 5);
  assert.equal(call<unknown[]>("tables").length, 6);
  assert.equal(
    call<{ entries: unknown[] }>("checkout/history").entries.length,
    2,
  );
  assert.equal(call<unknown[]>("operations/kitchen").length, 1);
  assert.equal(call<unknown[]>("operations/bar").length, 1);
  assert.equal(call<unknown[]>("customers/accounts").length, 3);
});
test("login não é autenticação real e permissões de UX continuam separadas por perfil", () => {
  const { call, login } = fixture();
  login(3);
  assert.equal(call<{ roles: string[] }>("identity/me").roles[0], "WAITER");
  assert.throws(() => call("menu"), /perfil/);
  assert.throws(() => call("cash-drawers"), /perfil/);
  call("identity/logout", "POST");
  assert.throws(() => call("checkout"), /perfil/);
});
test("pedido e idempotência sobrevivem a releitura; reenvio divergente não duplica", () => {
  const { storage, call, login } = fixture();
  login(3);
  const body = order();
  const result = call<{ id: string }>("service-sessions", "POST", body);
  assert.deepEqual(call("service-sessions", "POST", body), result);
  assert.equal(
    loadLocalState(storage).items.filter((i) => i.productId === "soda-01")
      .length,
    1,
  );
  assert.throws(
    () => call("service-sessions", "POST", { ...body, tableId: "table-04" }),
    /reenvio/,
  );
  assert.equal(call<Statement>("checkout/103").amountInCents, 700);
  assert.equal(
    (localTransaction(storage, "checkout/103") as object) instanceof Object,
    true,
  );
});
test("produto x adicional por unidade e snapshots preservam preço no catálogo", () => {
  const { storage, call, login } = fixture();
  login(3);
  const body = order("burger-01", 3);
  body.tabs[0].items[0] = {
    ...body.tabs[0].items[0],
    modifiers: [{ groupId: "meat-point", optionId: "medium" }],
    ingredients: [{ ingredientId: "queijo", action: "ADD", quantity: 2 }],
  } as (typeof body.tabs)[0]["items"][number];
  call("service-sessions", "POST", body);
  assert.equal(call<Statement>("checkout/103").amountInCents, 12900);
  const state = loadLocalState(storage);
  state.products.find((p) => p.id === "burger-01")!.priceInCents = 1;
  storage.setItem(demoStorageKey, JSON.stringify(state));
  assert.equal(call<Statement>("checkout/103").amountInCents, 12900);
});
test("regras de personalização e falhas não deixam atendimento parcial", () => {
  const { storage, call, login } = fixture();
  login(3);
  const before = storage.getItem(demoStorageKey);
  assert.throws(
    () => call("service-sessions", "POST", order("burger-01")),
    /Ponto/,
  );
  assert.equal(storage.getItem(demoStorageKey), before);
  const invalid = order();
  invalid.tabs[0].items[0].quantity = 0;
  assert.throws(() => call("service-sessions", "POST", invalid), /Quantidade/);
  assert.equal(storage.getItem(demoStorageKey), before);
});
test("agrupa configurações iguais e separa personalizações diferentes", () => {
  const { storage, call, login } = fixture();
  login(3);
  const body = order();
  body.tabs[0].items.push(structuredClone(body.tabs[0].items[0]));
  call("service-sessions", "POST", body);
  assert.equal(
    loadLocalState(storage).items.filter((i) => i.productId === "soda-01")
      .length,
    1,
  );
  assert.equal(call<Statement>("checkout/103").items[0].quantity, 2);
});
test("divisão financeira não duplica unidades e preserva centavos de cada lançamento", () => {
  const { storage, call, login } = fixture();
  login(2);
  call("operations/tabs", "POST", {
    number: "106",
    customerName: "Cliente Fictício",
    customerPhone: "11900000006",
  });
  login(3);
  const state = loadLocalState(storage);
  state.products.find((p) => p.id === "soda-01")!.priceInCents = 101;
  storage.setItem(demoStorageKey, JSON.stringify(state));
  call("service-sessions", "POST", {
    requestId: crypto.randomUUID(),
    tableId: "table-03",
    tabs: [
      {
        number: "103",
        items: [
          {
            productId: "soda-01",
            quantity: 2,
            allocations: [1, 1],
            requestedBy: "103",
            participants: ["103", "106"],
            modifiers: [],
            ingredients: [],
          },
        ],
      },
      { number: "106", items: [] },
    ],
  });
  assert.equal(call<Statement>("checkout/103").amountInCents, 102);
  assert.equal(call<Statement>("checkout/106").amountInCents, 100);
  assert.equal(
    loadLocalState(storage).items.filter((i) => i.productId === "soda-01")[0]
      .quantity,
    2,
  );
});
test("pagamento parcial com dois métodos só fecha ao quitar e é idempotente", () => {
  const { storage, call, login } = fixture();
  login(3);
  call("service-sessions", "POST", order());
  login(1);
  let a = call<Statement>("checkout/103");
  const partial = {
    requestId: crypto.randomUUID(),
    openedAt: a.openedAt,
    expectedBalanceInCents: a.remainingInCents,
    amountInCents: 200,
    method: "PIX",
  };
  const r = call<{ closed: boolean; statement: Statement }>(
    "checkout/103",
    "POST",
    partial,
  );
  assert.equal(r.closed, false);
  assert.equal(r.statement.remainingInCents, 500);
  call("checkout/103", "POST", partial);
  a = call<Statement>("checkout/103");
  assert.equal(a.payments.length, 1);
  assert.throws(
    () =>
      call("checkout/103", "POST", {
        ...partial,
        requestId: crypto.randomUUID(),
        amountInCents: 9999,
      }),
    /saldo|Saldo/,
  );
  call("checkout/103", "POST", {
    requestId: crypto.randomUUID(),
    openedAt: a.openedAt,
    expectedBalanceInCents: 500,
    amountInCents: 500,
    method: "CASH",
  });
  assert.ok(
    loadLocalState(storage).tabs.find((t) => t.number === "103")!.closedAt,
  );
  assert.equal(
    call<{ entries: { number: string }[] }>("checkout/history").entries[0]
      .number,
    "103",
  );
  const t = call<{ id: string; status: string }[]>("tables").find(
    (t) => t.id === "table-03",
  )!;
  assert.equal(t.status, "CLEANING");
});
test("uma comanda só pode estar numa mesa; transferência atualiza produção e libera origem em 2 min", () => {
  const { storage, call, login } = fixture();
  login(3);
  const session = call<{ id: string }>("service-sessions", "POST", order());
  assert.throws(
    () => call("service-sessions", "POST", { ...order(), tableId: "table-04" }),
    /outra mesa/,
  );
  call("tables/table-03/attendance", "PATCH", {
    sessionId: session.id,
    targetId: "table-04",
  });
  login(0);
  const soda = call<{ name: string; table: string }[]>("operations/bar").find(
    (i) => i.name === "Refrigerante",
  )!;
  assert.equal(soda.table, "04");
  const state = loadLocalState(storage),
    table = state.tables.find((t) => t.id === "table-03")!;
  assert.ok(Date.parse(table.availableAt!) - Date.now() <= 120000);
  table.availableAt = new Date(Date.now() - 1).toISOString();
  storage.setItem(demoStorageKey, JSON.stringify(state));
  assert.equal(
    call<{ id: string; status: string }[]>("tables").find(
      (t) => t.id === table.id,
    )!.status,
    "FREE",
  );
});
test("não libera mesa ativa e permite liberar mesa vazia em limpeza", () => {
  const { call, login } = fixture();
  login(3);
  assert.throws(
    () => call("tables/table-01/status", "PATCH", { status: "FREE" }),
    /comandas/,
  );
  call("tables/table-03/status", "PATCH", { status: "OCCUPIED" });
  call("tables/table-03/status", "PATCH", { status: "FREE" });
  assert.equal(
    call<{ id: string; status: string }[]>("tables").find(
      (t) => t.id === "table-03",
    )!.status,
    "FREE",
  );
});
test("comandas duplicadas ou fechadas há menos de uma hora não podem ser abertas", () => {
  const { call, login } = fixture();
  login(2);
  for (const number of ["101", "104"])
    assert.throws(
      () =>
        call("operations/tabs", "POST", {
          number,
          customerName: "Pessoa Fictícia",
          customerPhone: "11900000009",
        }),
      /aberto|reservado/,
    );
});
test("histórico pesquisa por nome/telefone, reativa em até uma hora e bloqueia saldo devedor", () => {
  const { call, login } = fixture();
  login(1);
  const entries = call<{ entries: { id: string; number: string }[] }>(
    "checkout/history?by=phone&value=11900000001",
  ).entries;
  const closing = entries.find((c) => c.number === "104")!;
  call("checkout/history/" + closing.id + "/reactivate", "POST");
  assert.ok(call<Statement>("checkout/104"));
  assert.throws(
    () => call("checkout/history/" + closing.id + "/reactivate", "POST"),
    /reativada/,
  );
  const debt = call<{ entries: { id: string; number: string }[] }>(
    "checkout/history",
  ).entries.find((c) => c.number === "105")!;
  assert.throws(
    () => call("checkout/history/" + debt.id + "/reactivate", "POST"),
    /reativada/,
  );
});
test("cancelamento na fila funciona; garçom não cancela em preparo; concluídos somem da fila", () => {
  const { call, login } = fixture();
  login(3);
  call("service-sessions", "POST", order());
  const item = call<Statement>("checkout/103").items[0];
  call("checkout/103/items/" + item.id + "/cancel", "POST", {
    reason: "Cliente desistiu",
  });
  assert.equal(call<Statement>("checkout/103").amountInCents, 0);
  const burger = call<{ id: string }[]>("operations/waiter")[0];
  login(5);
  call("operations/kitchen/" + burger.id + "/start", "POST");
  login(3);
  assert.throws(
    () =>
      call("checkout/101/items/" + burger.id + "/cancel", "POST", {
        reason: "Desistência",
      }),
    /preparo/,
  );
  login(5);
  call("operations/kitchen/" + burger.id + "/complete", "POST");
  login(3);
  assert.equal(
    call<{ id: string }[]>("operations/waiter").some((i) => i.id === burger.id),
    false,
  );
});
test("disponibilidade do insumo bloqueia venda e preserva dados após nova leitura", () => {
  const { storage, call, login } = fixture();
  login(1);
  call("checkout/availability/ingredients/cebola", "PATCH", { active: false });
  assert.equal(
    (
      localTransaction(storage, "checkout/availability") as {
        products: { id: string; available: boolean }[];
      }
    ).products.find((p) => p.id === "burger-01")!.available,
    false,
  );
  login(3);
  assert.equal(
    call<{ id: string }[]>("catalog").some((p) => p.id === "burger-01"),
    false,
  );
});
test("gaveta é exclusiva e gerente ajusta saldo sem abrir turno", () => {
  const { call, login } = fixture();
  login(0);
  let drawers =
    call<
      { id: string; balanceInCents: number; shift: { id: string } | null }[]
    >("cash-drawers");
  const free = drawers.find((d) => !d.shift)!;
  call("cash-drawers/" + free.id + "/balance", "POST", {
    expectedShiftId: null,
    expectedBalanceInCents: 0,
    balanceInCents: 5000,
    reason: "Saldo inicial",
  });
  call("cash-shifts", "POST", {
    drawerId: free.id,
    openingInCents: 5000,
    confirmationInCents: 5000,
  });
  login(1);
  assert.throws(
    () =>
      call("cash-shifts", "POST", {
        drawerId: free.id,
        openingInCents: 5000,
        confirmationInCents: 5000,
      }),
    /turno aberto/,
  );
  assert.throws(() => call("cash-drawers"), /perfil/);
  login(0);
  drawers = call("cash-drawers");
  assert.equal(drawers.find((d) => d.id === free.id)!.balanceInCents, 5000);
});
test("falha no armazenamento não confirma pedido nem perde dados anteriores", () => {
  const { storage, login } = fixture();
  login(3);
  const before = storage.getItem(demoStorageKey);
  const broken = {
    getItem: storage.getItem,
    setItem: () => {
      throw new Error("quota");
    },
  };
  assert.throws(
    () => localTransaction(broken, "service-sessions", "POST", order()),
    /salvar no navegador/,
  );
  assert.equal(storage.getItem(demoStorageKey), before);
});
test("armazenamento inválido não é sobrescrito silenciosamente", () => {
  const storage = setup();
  storage.setItem(demoStorageKey, "not json");
  assert.throws(() => loadLocalState(storage), /corrompidos/);
  assert.equal(storage.getItem(demoStorageKey), "not json");
});
test("cardápio cadastrado na demo aparece no catálogo sem depender da API", () => {
  const { call, login } = fixture();
  login(0);
  const categoryId = crypto.randomUUID(),
    productId = crypto.randomUUID();
  call("menu/categories/" + categoryId, "PUT", { name: "Lanches fictícios" });
  call("menu/products/" + productId, "PUT", {
    name: "Sanduíche demo",
    description: "Teste",
    image: "",
    priceInCents: 2200,
    categoryId,
    station: "KITCHEN",
    active: true,
    variants: [],
    containerIds: [],
    modifierGroupIds: [],
    ingredients: [],
  });
  assert.ok(call<{ id: string }[]>("catalog").some((p) => p.id === productId));
});
test("cliente cadastrado é reutilizado na abertura e saldo devedor tem histórico e recebimento", () => {
  const { call, login } = fixture();
  login(2);
  const customer = call<{ id: string }>("customers", "POST", {
    name: "Pessoa Fictícia",
    phone: "11911112222",
  });
  call("operations/tabs", "POST", { number: "108", customerId: customer.id });
  login(3);
  const body = order();
  body.tabs[0].number = "108";
  body.tabs[0].items[0].requestedBy = "108";
  body.tabs[0].items[0].participants = ["108"];
  call("service-sessions", "POST", body);
  const a = call<Statement>("checkout/108");
  call("checkout/108/close-credit", "POST", {
    requestId: crypto.randomUUID(),
    openedAt: a.openedAt,
    expectedBalanceInCents: 700,
  });
  login(0);
  const account = call<{
    balanceInCents: number;
    closings: { debt: { id: string } }[];
  }>("customers/" + customer.id + "/account");
  assert.equal(account.balanceInCents, 700);
  const drawer = call<{ id: string; shift: unknown }[]>("cash-drawers").find(
    (d) => !d.shift,
  )!;
  call("cash-shifts", "POST", {
    drawerId: drawer.id,
    openingInCents: 0,
    confirmationInCents: 0,
  });
  call("customers/debts/" + account.closings[0].debt.id + "/payments", "POST", {
    requestId: crypto.randomUUID(),
    expectedBalanceInCents: 700,
    amountInCents: 700,
    method: "PIX",
  });
  assert.equal(
    call<{ balanceInCents: number }>("customers/" + customer.id + "/account")
      .balanceInCents,
    0,
  );
});
test("estoque mantém movimentações e recusa saída acima do saldo", () => {
  const { call, login } = fixture();
  login(6);
  const items = call<{ id: string; quantity: number }[]>("operations/stock");
  const item = items[0];
  call("operations/stock/" + item.id + "/movements", "POST", {
    requestId: crypto.randomUUID(),
    delta: 100,
    reason: "Recebimento fictício",
  });
  assert.equal(
    call<{ id: string; quantity: number }[]>("operations/stock")[0].quantity,
    item.quantity + 100,
  );
  assert.throws(
    () =>
      call("operations/stock/" + item.id + "/movements", "POST", {
        requestId: crypto.randomUUID(),
        delta: -999999,
        reason: "Saída",
      }),
    /insuficiente/,
  );
});
test("agenda persiste mesas reservadas e detecta sobreposição", () => {
  const { call, login } = fixture();
  login(2);
  const start = new Date(Date.now() + 7200000).toISOString(),
    end = new Date(Date.now() + 10800000).toISOString();
  const data = {
    kind: "RESERVATION",
    status: "PLANNED",
    title: "Reserva fictícia",
    startsAt: start,
    endsAt: end,
    tableIds: ["table-03"],
    sectors: [],
    notes: "Teste",
  };
  const entry = call<{ id: string }>("reception/schedule", "POST", data);
  const rows =
    call<{ id: string; reservedTables: { name: string }[] }[]>(
      "reception/schedule",
    );
  assert.equal(
    rows.find((r) => r.id === entry.id)!.reservedTables[0].name,
    "03",
  );
  assert.throws(() => call("reception/schedule", "POST", data), /reserva/);
});
test("perfil por aba é separado dos dados compartilhados", () => {
  const storage = setup();
  loadLocalState(storage);
  const manager = demoEmployees[0].id,
    waiter = demoEmployees[3].id;
  assert.equal(
    (
      localTransaction(storage, "identity/me", "GET", undefined, manager) as {
        id: string;
      }
    ).id,
    manager,
  );
  assert.equal(
    (
      localTransaction(storage, "identity/me", "GET", undefined, waiter) as {
        id: string;
      }
    ).id,
    waiter,
  );
  assert.throws(
    () => localTransaction(storage, "menu", "GET", undefined, waiter),
    /perfil/,
  );
});
