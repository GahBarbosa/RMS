"use client";

import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { apiRequest } from "@/features/identity/identity-api";
import { TabCheckout, errorMessage, type Statement } from "@/features/checkout/TabCheckout";
import "@/features/identity/identity.css";
import { getTables } from "@/features/orders/service-sessions.api";
import type { RestaurantTable } from "@/features/orders/types";

const statusNames = {
  PENDING: "Pendente", PREPARING: "Em preparo", READY: "Pronto", DELIVERED: "Entregue",
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

type Attendance = {
  id: string;
  tabs: { customerName?: string | null; customerPhone?: string | null; number: string; payment: { id: string } | null }[];
  orders: {
    id: string;
    createdAt: string;
    items: {
      id: string; productName: string; quantity: number;
      productionStatus: keyof typeof statusNames;
      participants: { amountInCents: number; tab: { number: string } }[];
    }[];
  }[];
};

export default function TablePage() {
  return <Suspense fallback={<main className="ops-page waiter-tables-page">Carregando mesa…</main>}><TableContent /></Suspense>;
}

function TableContent() {
  const { id } = useParams<{ id: string }>();
  return <TableDetails key={id} id={id} />;
}

function TableDetails({ id }: { id: string }) {
  const router = useRouter();
  const [statement, setStatement] = useState<Statement>();
  const [tables, setTables] = useState<RestaurantTable[]>();
  const [error, setError] = useState("");
  const [attendance, setAttendance] = useState<Attendance | null>();
  const [closing, setClosing] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getTables().then((data) => {
      if (active) setTables(data);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Falha ao carregar as mesas.");
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    let active = true;
    apiRequest<Attendance | null>(`tables/${encodeURIComponent(id)}/attendance`)
      .then((data) => { if (active) setAttendance(data); })
      .catch((cause: unknown) => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; };
  }, [id]);

  async function refreshAttendance() {
    setStatement(undefined);
    setTransferOpen(false);
    setAttendance(undefined);
    setError("");
    setBusy(true);
    try {
      setAttendance(await apiRequest<Attendance | null>(`tables/${encodeURIComponent(id)}/attendance`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao consultar a mesa.");
    } finally {
      setBusy(false);
    }
  }

  async function openCheckout(number: string, allowUnlinkedOnly = false) {
    setBusy(true);
    setError("");
    try {
      const account = await apiRequest<Statement>(`checkout/${encodeURIComponent(number)}`);
      if (allowUnlinkedOnly && account.table && !attendance?.tabs.some((tab) => tab.number === number)) {
        setError(`A comanda ${number} está vinculada à mesa ${account.table}.`);
        return;
      }
      setStatement(account);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const table = tables?.find((entry) => entry.id === id);

  return (
    <main className="ops-page waiter-tables-page waiter-receipt-page">
      <div className="waiter-content">
        <header className="ops-header"><h1>{table ? `Mesa ${table.name}` : "Comandas da mesa"}</h1></header>
        {error && <p role="alert" className="ops-error">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {statement && <div className="ri-shell waiter-checkout" data-theme="dark">
          <button type="button" className="ri-secondary" onClick={() => setStatement(undefined)}>Voltar à mesa</button>
          <TabCheckout statement={statement} onPaid={(message) => {
            setStatement(undefined);
            setNotice(message);
            setAttempt((current) => current + 1);
            void refreshAttendance();
          }} />
        </div>}
        {!statement && (attendance !== undefined) && (
          <section className="waiter-list waiter-table-details receipt-actions">
            <button type="button" disabled={busy} aria-expanded={closing} onClick={() => setClosing(!closing)}>
              {closing ? "Recolher fechamento" : "Finalizar mesa"}
            </button>
            {closing && (
              <>
                {attendance?.tabs.some((tab) => !tab.payment) && (
                  <div className="waiter-table-grid" role="group" aria-label="Comandas abertas da mesa">
                    {attendance.tabs.filter((tab) => !tab.payment).map(({ number }) => (
                      <button type="button" key={number} disabled={busy}
                        aria-label={`Finalizar comanda ${number}`}
                        onClick={() => void openCheckout(number)}>{number}</button>
                    ))}
                  </div>
                )}
                <form className="ops-form" onSubmit={(event) => {
                  event.preventDefault();
                  if (busy) return;
                  const number = String(new FormData(event.currentTarget).get("number"));
                  void openCheckout(number, true);
                }}>
                  <label>Outra comanda
                    <input name="number" inputMode="numeric" pattern="[0-9]{1,6}" maxLength={6}
                      placeholder="Número da comanda" required disabled={busy} />
                  </label>
                  <button disabled={busy}>Consultar</button>
                </form>
              </>
            )}
          </section>
        )}
        {!statement && (
        <section className="waiter-list waiter-table-details receipt-sheet">
          <div className="receipt-masthead"><strong>RMS</strong><span>Resumo de consumo</span><span>{table ? `Mesa ${table.name}` : "Atendimento da mesa"}{table?.sector ? ` · ${table.sector}` : ""}</span></div>
          {attendance === undefined && !error && <p role="status">Consultando atendimento…</p>}
          {attendance === null && <p>Nenhum atendimento nesta mesa.</p>}
          {attendance && <>
            <div className="waiter-detail-heading">
              <h2>Comandas</h2>
              <button type="button" className="waiter-transfer-icon"
                aria-label="Transferir atendimento" title="Transferir atendimento"
                aria-expanded={transferOpen} disabled={busy}
                onClick={() => setTransferOpen(!transferOpen)}>⇄</button>
            </div>
            {attendance.tabs.map((tab) => {
              const items = attendance.orders.flatMap((order) => order.items.flatMap((item) => {
                const share = item.participants.find((entry) => entry.tab.number === tab.number);
                return share ? [{ item, amount: share.amountInCents }] : [];
              }));
              const total = items.reduce((sum, { amount }) => sum + amount, 0);
              return (
                <section className="waiter-tab" key={tab.number} aria-label={`Comanda ${tab.number}`}>
                  {!tab.payment && <button type="button" className="waiter-tab-trigger"
                    aria-label={`Pagar comanda ${tab.number}`} disabled={busy || !!statement}
                    onClick={() => void openCheckout(tab.number)} />}
                  <h3><span>Comanda {tab.number}</span>{tab.payment && <small>Fechada</small>}</h3>
                  <div className="receipt-customer">{tab.customerName && <p>{tab.customerName}</p>}{tab.customerPhone && <p>{tab.customerPhone}</p>}</div>
                                  {items.length === 0 && <p>Sem itens</p>}
                  {items.length > 0 && <div className="receipt-item-columns"><span>Produtos</span><span>Valor</span></div>}
                  <ul>{items.map(({ item, amount }) => {
                    const others = item.participants.filter((entry) => entry.tab.number !== tab.number);
                    const done = item.productionStatus === "READY" || item.productionStatus === "DELIVERED";
                    const label = `${item.quantity}× ${item.productName}`;
                    return <li key={item.id} className="waiter-tab-item">
                      <span>
                        {done ? <s>{label}</s> : label}
                        {others.length > 0 && <span title="Comandas que dividiram o item"> [{others.map(({ tab }) => tab.number).join(", ")}]</span>}
                      </span>
                      <span className="receipt-item-value">{currency.format(amount / 100)}</span>
                      <small>{statusNames[item.productionStatus]}</small>
                    </li>;
                  })}</ul>
                  <footer><span>Total da comanda</span><strong>{currency.format(total / 100)}</strong></footer>
                </section>
              );
            })}
            <div className="receipt-end"><span>*** Fim do resumo ***</span><small>Valores dos itens correspondem à participação de cada comanda.</small></div>
            {transferOpen && <form className="ops-form" onSubmit={async (event) => {
              event.preventDefault();
              const targetId = String(new FormData(event.currentTarget).get("targetId"));
              setBusy(true);
              setError("");
              try {
                await apiRequest(`tables/${encodeURIComponent(id)}/attendance`, "PATCH", { sessionId: attendance.id, targetId });
                const destination = tables?.find(({ id }) => id === targetId);
                setNotice(`Atendimento transferido para a mesa ${destination?.name ?? targetId}.`);
                setAttempt((current) => current + 1);
                router.replace(`/operacao/garcom/mesas/${encodeURIComponent(targetId)}`);
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : "Falha ao transferir o atendimento.");
              } finally {
                setBusy(false);
              }
            }}>
              <label>Mesa de destino
                <select name="targetId" required defaultValue="">
                  <option value="" disabled>Selecione uma mesa livre</option>
                  {tables?.filter(({ id, status }) => id !== id && status === "FREE").map((target) => (
                    <option key={target.id} value={target.id}>Mesa {target.name} · {target.sector}</option>
                  ))}
                </select>
              </label>
              <button disabled={busy}>Transferir atendimento</button>
            </form>}
          </>}
        </section>
        )}
      </div>
    </main>
  );
}
