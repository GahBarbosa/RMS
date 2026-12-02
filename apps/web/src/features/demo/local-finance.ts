import {
  access,
  employee,
  fail,
  find,
  id,
  integer,
  now,
  openTab,
  paymentMethod,
  releaseSession,
  statement,
  str,
  type Data,
  type LocalState,
  type Receipt,
  type Shift,
  type Tab,
} from "./local-model.ts";
export function activeShift(s: LocalState) {
  return s.shifts.find(
    (sh) => sh.employeeId === employee(s).id && !sh.closedAt,
  );
}
export function shiftSummary(s: LocalState, sh: Shift) {
  const received = { CASH: 0, PIX: 0, DEBIT: 0, CREDIT: 0 };
  s.receipts
    .filter((r) => r.shiftId === sh.id)
    .forEach((r) => {
      received[r.method] += r.amountInCents;
    });
  const suppliesInCents = sh.movements
    .filter((m) => m.kind === "SUPPLY")
    .reduce(
      (v, m) =>
        v + (m.corrections[0]?.correctedAmountInCents ?? m.amountInCents),
      0,
    );
  const withdrawalsInCents = sh.movements
    .filter((m) => m.kind === "WITHDRAWAL")
    .reduce(
      (v, m) =>
        v + (m.corrections[0]?.correctedAmountInCents ?? m.amountInCents),
      0,
    );
  return {
    ...sh,
    received,
    suppliesInCents,
    withdrawalsInCents,
    expectedCashInCents:
      sh.openingInCents +
      received.CASH +
      suppliesInCents -
      withdrawalsInCents +
      sh.adjustmentsInCents,
  };
}
export function drawerBalance(s: LocalState, drawerId: string) {
  const sh = s.shifts.find((sh) => sh.drawerId === drawerId && !sh.closedAt);
  return sh
    ? shiftSummary(s, sh).expectedCashInCents
    : find(s.drawers, drawerId).balanceInCents;
}
export function collect(
  s: LocalState,
  tabId: string,
  amount: number,
  method: unknown,
): Receipt {
  const e = employee(s),
    shift = activeShift(s);
  if ((e.roles.includes("CASHIER") || e.roles.includes("MANAGER")) && !shift)
    fail("Abra um turno de caixa antes de receber.");
  const receipt = {
    tabId,
    amountInCents: amount,
    method: paymentMethod(method),
    employee: { name: e.name },
    createdAt: now(),
    shiftId: shift?.id ?? null,
  };
  s.receipts.push(receipt);
  return receipt;
}
function close(s: LocalState, tab: Tab, credit: boolean) {
  const account = statement(s, tab);
  if (credit && !tab.customerId)
    fail("Escolha um cliente cadastrado para encerrar com saldo devedor.");
  s.closings.push({
    id: id(),
    tabId: tab.id,
    number: tab.number,
    customerId: tab.customerId,
    customerName: tab.customerName,
    customerPhone: tab.customerPhone,
    openedAt: tab.openedAt,
    paidAt: now(),
    amountInCents: account.amountInCents,
    method: account.payments.at(-1)?.method ?? "CASH",
    tableName: account.table ?? null,
    employee: { name: employee(s).name },
    itemsSnapshot: account.items,
    payments: s.receipts.filter((p) => p.tabId === tab.id),
    debt:
      credit && account.remainingInCents > 0
        ? {
            id: id(),
            amountInCents: account.remainingInCents,
            paidInCents: 0,
            receipts: [],
          }
        : null,
    reactivated: false,
  });
  tab.closedAt = now();
  releaseSession(s, tab.sessionId);
}
export function checkout(
  s: LocalState,
  parts: string[],
  method: string,
  b: Data,
  query: URLSearchParams,
): unknown {
  access(s, ["CASHIER", "RECEPTION", "WAITER"]);
  if (!parts.length)
    return s.tabs.filter((t) => !t.closedAt).map((t) => ({ number: t.number }));
  if (parts[0] === "history") {
    if (parts[1]) {
      const closing = find(s.closings, parts[1]);
      const canReactivate =
        !closing.reactivated &&
        !closing.debt &&
        Date.parse(closing.paidAt) > Date.now() - 3600000 &&
        !s.tabs.some((t) => t.number === closing.number && !t.closedAt);
      if (parts[2] === "reactivate") {
        if (!canReactivate) fail("Esta comanda não pode ser reativada.");
        const tab = find(s.tabs, closing.tabId);
        tab.closedAt = null;
        closing.reactivated = true;
        const session = s.sessions.find((a) => a.id === tab.sessionId);
        if (session) {
          const t = find(s.tables, session.tableId);
          if (
            s.sessions.some(
              (a) => a.tableId === t.id && a.id !== session.id && !a.closedAt,
            )
          )
            fail("A mesa já possui outro atendimento.");
          session.closedAt = null;
          t.occupancy = "OCCUPIED";
          t.availableAt = null;
        }
        return { number: tab.number };
      }
      return { ...closing, canReactivate };
    }
    const by = query.get("by") ?? "recent",
      value = (query.get("value") ?? "").toLocaleLowerCase("pt-BR");
    const rows = s.closings
      .filter(
        (c) =>
          by === "recent" ||
          String(
            by === "phone"
              ? c.customerPhone
              : by === "name"
                ? c.customerName
                : c.number,
          )
            .toLocaleLowerCase("pt-BR")
            .includes(value),
      )
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
    const page = Number(query.get("page") ?? 0),
      start = page * 10;
    return {
      entries: rows
        .slice(start, start + 10)
        .map((c) => ({
          ...c,
          canReactivate:
            !c.reactivated &&
            !c.debt &&
            Date.parse(c.paidAt) > Date.now() - 3600000 &&
            !s.tabs.some((t) => t.number === c.number && !t.closedAt),
        })),
      hasMore: rows.length > start + 10,
    };
  }
  const tab = openTab(s, parts[0]);
  if (method === "GET") return statement(s, tab);
  if (parts[1] === "items") {
    access(s, ["CASHIER", "WAITER"]);
    const item = find(s.items, parts[2]);
    if (!item.participants.some((p) => p.tabId === tab.id) || item.canceledAt)
      fail("Produto não disponível para cancelamento.");
    const e = employee(s);
    if (
      e.roles.includes("WAITER") &&
      !e.roles.includes("MANAGER") &&
      item.productionStatus !== "PENDING"
    )
      fail("O preparo já começou.");
    const reason = str(b.reason, "Motivo", 3);
    for (const participant of item.participants)
      if (
        statement(s, find(s.tabs, participant.tabId)).remainingInCents <
          participant.amountInCents ||
        find(s.tabs, participant.tabId).closedAt
      )
        fail("Cancelamento exige tratar valores já recebidos.");
    item.canceledAt = now();
    item.cancellationReason = reason;
    return statement(s, tab);
  }
  const account = statement(s, tab);
  if (
    b.openedAt !== tab.openedAt ||
    b.expectedBalanceInCents !== account.remainingInCents
  )
    fail("O saldo mudou. Atualize a comanda.");
  if (parts[1] === "close-credit") {
    access(s, ["CASHIER", "WAITER"]);
    if (account.remainingInCents <= 0) fail("Comanda sem saldo devedor.");
    close(s, tab, true);
    return { closed: true, remainingInCents: 0 };
  }
  if (parts[1] === "close-no-debt") {
    if (account.remainingInCents !== 0) fail("Há débito pendente.");
    close(s, tab, false);
    return { closed: true, remainingInCents: 0 };
  }
  access(s, ["CASHIER", "WAITER"]);
  const amount = integer(
    b.amountInCents,
    "Pagamento",
    account.remainingInCents === 0 ? 0 : 1,
  );
  if (amount > account.remainingInCents) fail("Pagamento maior que o saldo.");
  if (amount) collect(s, tab.id, amount, b.method);
  const current = statement(s, tab);
  if (current.remainingInCents === 0) close(s, tab, false);
  return {
    closed: current.remainingInCents === 0,
    remainingInCents: current.remainingInCents,
    statement: current,
  };
}
export function cashShifts(
  s: LocalState,
  parts: string[],
  method: string,
  b: Data,
): unknown {
  const e = access(s, ["CASHIER"]);
  const current = activeShift(s);
  if (parts[0] === "current")
    return {
      pendingShiftId: null,
      shift: current ? shiftSummary(s, current) : null,
      recentClosed: s.shifts
        .filter((sh) => sh.employeeId === e.id && sh.closedAt)
        .slice(-5)
        .reverse(),
      drawers: s.drawers
        .filter((d) => d.active)
        .map((d) => ({
          id: d.id,
          name: d.name,
          occupiedBy:
            s.shifts.find((sh) => sh.drawerId === d.id && !sh.closedAt)
              ?.employeeName ?? null,
        })),
    };
  if (!parts.length && method === "POST") {
    if (current) fail("Você já possui um turno aberto.");
    const drawer = find(s.drawers, str(b.drawerId)),
      amount = integer(b.openingInCents);
    if (
      !drawer.active ||
      s.shifts.some((sh) => sh.drawerId === drawer.id && !sh.closedAt)
    )
      fail("Gaveta ocupada ou indisponível.");
    if (amount !== b.confirmationInCents || amount !== drawer.balanceInCents)
      fail("Contagem não confere com o saldo registrado.");
    const sh: Shift = {
      id: id(),
      employeeId: e.id,
      employeeName: e.name,
      drawerId: drawer.id,
      drawerName: drawer.name,
      openingInCents: amount,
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
      expectedCashInCents: amount,
      adjustments: [],
      movements: [],
    };
    s.shifts.push(sh);
    return sh;
  }
  if (!current || current.id !== parts[0]) fail("Turno indisponível.");
  const summary = shiftSummary(s, current);
  if (b.expectedCashInCents !== summary.expectedCashInCents)
    fail("Saldo alterado. Atualize.");
  if (parts[1] === "close") {
    const counted = integer(b.countedInCents),
      difference = counted - summary.expectedCashInCents;
    if (
      difference &&
      (typeof b.notes !== "string" || b.notes.trim().length < 3)
    )
      fail("Justifique a diferença.");
    Object.assign(current, {
      ...summary,
      closedAt: now(),
      expectedClosingInCents: summary.expectedCashInCents,
      countedClosingInCents: counted,
      differenceInCents: difference,
      closingNotes: b.notes,
    });
    find(s.drawers, current.drawerId!).balanceInCents = counted;
    return current;
  }
  const amount = integer(b.amountInCents, "Valor", 1),
    reason = str(b.reason, "Motivo", 3);
  if (!["SUPPLY", "WITHDRAWAL"].includes(String(b.kind)))
    fail("Movimentação inválida.");
  if (b.kind === "WITHDRAWAL" && amount > summary.expectedCashInCents)
    fail("Saldo insuficiente.");
  current.movements.unshift({
    id: id(),
    kind: b.kind as "SUPPLY" | "WITHDRAWAL",
    amountInCents: amount,
    reason,
    createdAt: now(),
    corrections: [],
  });
  return shiftSummary(s, current);
}
export function cashDrawers(
  s: LocalState,
  parts: string[],
  method: string,
  b: Data,
): unknown {
  const e = access(s, []);
  if (method === "GET")
    return s.drawers.map((d) => ({
      ...d,
      balanceInCents: drawerBalance(s, d.id),
      shift:
        s.shifts
          .filter((sh) => sh.drawerId === d.id && !sh.closedAt)
          .map((sh) => shiftSummary(s, sh))[0] ?? null,
    }));
  if (!parts.length) {
    const drawer = {
      id: id(),
      name: str(b.name, "Nome", 2),
      active: true,
      balanceInCents: integer(b.balanceInCents),
      adjustments: [],
    };
    if (s.drawers.some((d) => d.name === drawer.name))
      fail("Nome de gaveta já cadastrado.");
    s.drawers.push(drawer);
    return drawer;
  }
  const drawer = find(s.drawers, parts[0]),
    balance = drawerBalance(s, drawer.id),
    sh = s.shifts.find((sh) => sh.drawerId === drawer.id && !sh.closedAt);
  if (
    b.expectedBalanceInCents !== balance ||
    (b.expectedShiftId ?? null) !== (sh?.id ?? null)
  )
    fail("Saldo ou turno alterado. Atualize.");
  const reason = str(b.reason, "Motivo", 3);
  let next = balance;
  let kind: "BALANCE" | "WITHDRAWAL" | "WITHDRAWAL_CORRECTION" = "BALANCE";
  let correctedAmountInCents: number | null = null;
  if (parts[1] === "balance") next = integer(b.balanceInCents);
  else if (parts[2]) {
    const movement =
      sh?.movements.find((m) => m.id === parts[2] && m.kind === "WITHDRAWAL") ??
      fail("Sangria não encontrada.");
    const old =
      movement.corrections[0]?.correctedAmountInCents ?? movement.amountInCents;
    if (b.expectedAmountInCents !== old) fail("Sangria alterada.");
    const amount = integer(b.amountInCents);
    next = balance + old - amount;
    correctedAmountInCents = amount;
    kind = "WITHDRAWAL_CORRECTION";
    movement.corrections.unshift({
      correctedAmountInCents: amount,
      employeeName: e.name,
      reason,
    });
  } else {
    next = balance - integer(b.amountInCents, "Sangria", 1);
    kind = "WITHDRAWAL";
  }
  if (next < 0) fail("Saldo insuficiente.");
  const adjustment = {
    id: id(),
    kind,
    previousBalanceInCents: balance,
    newBalanceInCents: next,
    deltaInCents: next - balance,
    employeeName: e.name,
    reason,
    createdAt: now(),
    correctedAmountInCents,
  };
  drawer.adjustments.unshift(adjustment);
  drawer.balanceInCents = next;
  if (sh) {
    sh.adjustments.unshift(adjustment);
    if (kind !== "WITHDRAWAL_CORRECTION")
      sh.adjustmentsInCents += next - balance;
  }
  return drawer;
}
