import {
  selectDemoSpaces,
  assertDemoSpaceAvailability,
} from "./local-schedule.ts";
import {
  access,
  employee,
  fail,
  find,
  id,
  integer,
  list,
  now,
  record,
  str,
  type Data,
  type LocalState,
  type Product,
  type Role,
} from "./local-model.ts";
import { collect } from "./local-finance.ts";
export function tools(
  s: LocalState,
  parts: string[],
  method: string,
  b: Data,
  query: URLSearchParams,
): unknown {
  if (parts[0] === "identity") {
    if (parts[1] === "demo")
      return { enabled: true, storage: "localStorage", employees: s.employees };
    if (parts[1] === "demo-login") {
      s.employeeId = find(s.employees, str(b.employeeId)).id;
      return null;
    }
    if (parts[1] === "logout") {
      s.employeeId = null;
      return null;
    }
    if (parts[1] === "me") return employee(s);
    access(s, []);
    if (parts[1] !== "employees") fail("Escolha um perfil de demonstração.");
    if (method === "GET") return s.employees;
    const roles = list(b.roles).map((r) => str(r));
    if (
      !roles.length ||
      roles.some(
        (r) =>
          ![
            "MANAGER",
            "CASHIER",
            "RECEPTION",
            "WAITER",
            "BAR",
            "KITCHEN",
            "STOCK",
          ].includes(r),
      )
    )
      fail("Funções inválidas.");
    const username = str(b.username).toLowerCase();
    if (s.employees.some((e) => e.username === username))
      fail("Usuário já cadastrado.");
    const profile = {
      id: id(),
      name: str(b.name),
      username,
      roles: roles as Role[],
    };
    s.employees.push(profile);
    return profile;
  }
  if (parts[0] === "customers") {
    access(s, ["RECEPTION", "CASHIER"]);
    const search = (query.get("search") ?? "").toLocaleLowerCase("pt-BR");
    const account = (c: LocalState["customers"][number]) => ({
      ...c,
      balanceInCents: s.closings
        .filter((x) => x.customerId === c.id && x.debt)
        .reduce((v, x) => v + x.debt!.amountInCents - x.debt!.paidInCents, 0),
    });
    if (parts[1] === "accounts") {
      access(s, []);
      return s.customers
        .filter((c) =>
          (c.name + " " + c.phone).toLocaleLowerCase("pt-BR").includes(search),
        )
        .map(account);
    }
    if (parts[2] === "account") {
      access(s, []);
      return {
        ...account(find(s.customers, parts[1])),
        closings: s.closings.filter((c) => c.customerId === parts[1]),
      };
    }
    if (parts[1] === "debts") {
      access(s, ["CASHIER"]);
      const closing =
        s.closings.find((c) => c.debt?.id === parts[2]) ??
        fail("Saldo devedor não encontrado.", 404);
      const debt = closing.debt!;
      if (b.expectedBalanceInCents !== debt.amountInCents - debt.paidInCents)
        fail("Saldo alterado. Atualize.");
      const amount = integer(b.amountInCents, "Pagamento", 1);
      if (amount > debt.amountInCents - debt.paidInCents)
        fail("Valor maior que o saldo.");
      debt.receipts.push(collect(s, closing.tabId, amount, b.method));
      debt.paidInCents += amount;
      return debt;
    }
    if (method === "GET")
      return s.customers.filter((c) =>
        (c.name + " " + c.phone).toLocaleLowerCase("pt-BR").includes(search),
      );
    access(s, ["RECEPTION"]);
    const phone = str(b.phone, "Telefone").replace(/\D/g, "");
    if (!/^\d{10,11}$/.test(phone)) fail("Telefone inválido.");
    if (s.customers.some((c) => c.phone === phone))
      fail("Telefone já cadastrado.");
    const customer = {
      id: id(),
      name: str(b.name, "Nome", 2),
      phone,
      createdAt: now(),
    };
    s.customers.push(customer);
    return customer;
  }
  if (parts[0] === "menu") {
    access(s, []);
    if (method === "GET")
      return {
        products: s.products.map((p) => ({
          ...p,
          modifierGroups: p.modifierGroups.map((g) =>
            find(s.modifierGroups, g.id),
          ),
        })),
        categories: s.categories,
        ingredients: s.ingredients,
        containers: s.containers,
        modifierGroups: s.modifierGroups,
      };
    const kind = parts[1],
      key = parts[2],
      name = str(b.name, "Nome", 2);
    if (kind === "products") {
      const categoryId = find(s.categories, str(b.categoryId)).id;
      const option = (v: unknown) => {
        const o = record(v);
        return {
          id: str(o.id),
          name: str(o.name),
          priceDeltaInCents: integer(o.priceDeltaInCents),
        };
      };
      const ingredients = list(b.ingredients)
        .map(record)
        .map((i) => {
          find(s.ingredients, str(i.ingredientId));
          return {
            ingredientId: str(i.ingredientId),
            standard: i.standard === true,
            removable: i.removable === true,
            addonInCents:
              i.addonInCents === null ? null : integer(i.addonInCents),
          };
        });
      if (!["BAR", "KITCHEN"].includes(String(b.station)))
        fail("Área de preparo inválida.");
      const product: Product = {
        id: key,
        name,
        categoryId,
        description: typeof b.description === "string" ? b.description : null,
        image: typeof b.image === "string" ? b.image : "",
        priceInCents: integer(b.priceInCents),
        station: b.station as "BAR" | "KITCHEN",
        active: b.active === true,
        variants: list(b.variants).map(option),
        containers: list(b.containerIds).map((v) => find(s.containers, str(v))),
        ingredients,
        modifierGroups: list(b.modifierGroupIds).map((v) =>
          find(s.modifierGroups, str(v)),
        ),
      };
      const existing = s.products.find((p) => p.id === key);
      if (existing) Object.assign(existing, product);
      else s.products.push(product);
      return product;
    }
    if (kind === "modifier-groups") {
      const minSelections = integer(b.minSelections),
        maxSelections = integer(b.maxSelections, "Máximo", 1);
      const options = list(b.options)
        .map(record)
        .map((o) => ({
          id: str(o.id),
          name: str(o.name),
          priceDeltaInCents: integer(o.priceDeltaInCents),
        }));
      if (minSelections > maxSelections || maxSelections > options.length)
        fail("Confira limites e opções do grupo.");
      const group = { id: key, name, minSelections, maxSelections, options };
      const existing = s.modifierGroups.find((g) => g.id === key);
      if (existing) Object.assign(existing, group);
      else s.modifierGroups.push(group);
      return group;
    }
    if (!["categories", "ingredients", "containers"].includes(kind))
      fail("Cadastro inválido.");
    const rows =
      kind === "ingredients"
        ? s.ingredients
        : kind === "categories"
          ? s.categories
          : s.containers;
    const existing = rows.find((r) => r.id === key);
    if (existing) existing.name = name;
    else if (kind === "ingredients")
      s.ingredients.push({ id: key, name, active: true });
    else rows.push({ id: key, name });
    return { id: key, name };
  }
  if (parts[0] === "operations" && parts[1] === "tabs") {
    access(s, ["RECEPTION"]);
    if (method === "GET") return s.tabs.filter((t) => !t.closedAt);
    const number = str(b.number, "Comanda");
    if (!/^\d{1,6}$/.test(number)) fail("Comanda inválida.");
    if (
      s.tabs.some(
        (t) =>
          t.number === number &&
          (!t.closedAt || Date.parse(t.closedAt) > Date.now() - 3600000),
      )
    )
      fail("Número aberto ou reservado para reativação por uma hora.");
    const customer = b.customerId ? find(s.customers, str(b.customerId)) : null;
    const name = customer?.name ?? str(b.customerName, "Nome", 2),
      phone =
        customer?.phone ?? str(b.customerPhone, "Telefone").replace(/\D/g, "");
    if (!/^\d{10,11}$/.test(phone)) fail("Telefone inválido.");
    const tab = {
      id: id(),
      number,
      customerId: customer?.id ?? null,
      customerName: name,
      customerPhone: phone,
      openedAt: now(),
      closedAt: null,
      sessionId: null,
    };
    s.tabs.push(tab);
    return tab;
  }
  if (parts[0] === "operations" && parts[1] === "stock") {
    const e = access(s, ["STOCK"]);
    if (method === "GET") return s.stock;
    if (!parts[2]) {
      const item = {
        id: id(),
        name: str(b.name, "Nome", 2),
        unit: str(b.unit),
        minimum: integer(b.minimum),
        quantity: 0,
        movements: [],
        counts: [],
      };
      s.stock.push(item);
      return item;
    }
    const item = find(s.stock, parts[2]);
    let delta: number;
    let reason: string;
    if (parts[3] === "counts") {
      const quantity = integer(b.quantity),
        day = str(b.day);
      reason = str(b.notes, "Observação", 2);
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      if (day !== today) fail("A contagem deve ser de hoje.");
      if (item.quantity !== b.expectedQuantity) fail("Saldo alterado.");
      if (item.counts.some((c) => c.day.slice(0, 10) === day))
        fail("Contagem do dia já registrada.");
      delta = quantity - item.quantity;
      item.counts.unshift({
        id: id(),
        day,
        previousQuantity: item.quantity,
        countedQuantity: quantity,
        difference: delta,
        notes: reason,
        createdAt: now(),
        employee: { name: e.name },
      });
      reason = `Contagem ${day}: ${reason}`;
    } else {
      if (
        typeof b.delta !== "number" ||
        !Number.isSafeInteger(b.delta) ||
        !b.delta
      )
        fail("Quantidade inválida.");
      delta = b.delta;
      reason = str(b.reason, "Motivo", 2);
    }
    if (item.quantity + delta < 0) fail("Estoque insuficiente.");
    integer(item.quantity + delta, "Saldo");
    item.quantity += delta;
    if (delta)
      item.movements.unshift({
        id: id(),
        delta,
        reason,
        createdAt: now(),
        employee: { name: e.name },
      });
    return item;
  }
  if (parts[0] === "reception" && parts[1] === "schedule") {
    const e = access(s, ["RECEPTION"]);
    if (method === "GET")
      return s.schedule
        .map((entry): Data => ({
          ...entry,
          reservedTables: list(entry.tableIds ?? []).map((v) =>
            find(s.tables, str(v)),
          ),
        }))
        .filter(
          (entry) =>
            (!query.get("from") ||
              Date.parse(String(entry.endsAt)) >
                Date.parse(query.get("from")!)) &&
            (!query.get("to") ||
              Date.parse(String(entry.startsAt)) <
                Date.parse(query.get("to")!)),
        );
    if (
      parts[2] &&
      b.expectedUpdatedAt !==
        s.schedule.find((v) => v.id === parts[2])?.updatedAt
    )
      fail("Registro alterado. Atualize.");
    const startsAt = str(b.startsAt),
      endsAt = str(b.endsAt);
    if (
      !Number.isFinite(Date.parse(startsAt)) ||
      Date.parse(endsAt) <= Date.parse(startsAt)
    )
      fail("Período inválido.");
    if (
      !["RESERVATION", "EVENT", "APPOINTMENT"].includes(String(b.kind)) ||
      !["PLANNED", "CONFIRMED", "CANCELED", "COMPLETED"].includes(
        String(b.status),
      )
    )
      fail("Tipo ou situação inválidos.");
    const spaces = selectDemoSpaces(b, s.tables);
    const candidate = { ...b, ...spaces };
    if (
      b.kind !== "APPOINTMENT" &&
      !["CANCELED", "COMPLETED"].includes(String(b.status))
    ) {
      assertDemoSpaceAvailability(
        candidate,
        s.schedule.filter(
          (entry) =>
            entry.id !== parts[2] &&
            entry.kind !== "APPOINTMENT" &&
            !["CANCELED", "COMPLETED"].includes(String(entry.status)),
        ),
        s.tables,
      );
    }
    const entry = {
      ...candidate,
      id: parts[2] ?? id(),
      title: str(b.title, "Título", 2),
      updatedAt: now(),
      createdById: e.id,
      updatedById: e.id,
    };
    if (parts[2])
      Object.assign(
        s.schedule.find((v) => v.id === parts[2]) ??
          fail("Registro não encontrado.", 404),
        entry,
      );
    else s.schedule.push(entry);
    return entry;
  }
  fail("Ação não disponível na demonstração.", 404);
}
