"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Wallet, CreditCard, LayoutDashboard, Package, ReceiptText, RefreshCw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Workspace, type WorkspaceAction } from "@/features/workspace/Workspace";
import { ClosedTabsPanel } from "@/features/checkout/ClosedTabsPanel";
import { AvailabilityPanel } from "@/features/checkout/AvailabilityPanel";
import "@/app/operacao/caixa/disponibilidade/availability.css";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/features/identity/identity-api";
import { landingPath } from "@/features/identity/operation-areas";
import { useTheme } from "@/features/identity/ThemeChoice";
import { refreshStock } from "@/features/stock/stock-store";
import { managerActions } from "@/features/management/manager-actions";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { refreshReception } from "@/features/reception/refresh";
import { useCashShift } from "./CashShiftContext";
import { CashShiftGate } from "./CashShiftGate";
import { CashShiftPanel } from "./CashShiftPanel";
import { TabCheckout, errorMessage, type Statement } from "@/features/checkout/TabCheckout";
import "@/app/operacao/dashboard.css";
import "@/app/operacao/caixa/checkout.css";

export function CheckoutWorkspace({ manager = false }: { manager?: boolean }) {
  const theme = useTheme();
  const [tabs, setTabs] = useState<{ number: string }[]>();
  const [statement, setStatement] = useState<Statement>();
  const { employee, state: cashState } = useCashShift();
  const hasCashShift = Boolean(cashState?.shift?.drawerId);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [navbarHost, setNavbarHost] = useState<HTMLElement | null>(null);
  const [progressHost, setProgressHost] = useState<HTMLElement | null>(null);
  const [modalAction, setModalAction] = useState<string | null>(null);
  const loadingRef = useRef(false);


  useEffect(() => {
    let active = true;
    const frame = requestAnimationFrame(() => {
      setProgressHost(document.getElementById("rms-progress-host"));
      setNavbarHost(document.getElementById("rms-navbar-workspace"));
    });
    if (!employee || (!manager && !hasCashShift)) return () => { active = false; cancelAnimationFrame(frame); };
    apiRequest<{ number: string }[]>("checkout").then((rows) => {
      if (active) setTabs(rows);
    }).catch((cause: unknown) => {
      if (active) setError(errorMessage(cause));
    }).finally(() => {
      if (active) setRefreshing(false);
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [attempt, employee, manager, hasCashShift, cashState?.shift?.id]);

  useEffect(() => {
    const refresh = () => { setRefreshing(true); setAttempt((current) => current + 1); };
    window.addEventListener("rms-tabs-reactivated", refresh);
    window.addEventListener("rms-tabs-closed", refresh);
    window.addEventListener("rms-reception-changed", refresh);
    return () => { window.removeEventListener("rms-tabs-reactivated", refresh); window.removeEventListener("rms-tabs-closed", refresh); window.removeEventListener("rms-reception-changed", refresh); };
  }, []);

  async function load(tabNumber: string) {
    if (loadingRef.current) return;
    loadingRef.current = true;
     setError(""); setBusy(true);
    try {
      setStatement(await apiRequest<Statement>(`checkout/${encodeURIComponent(tabNumber)}`));
      setModalAction(null);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { loadingRef.current = false; setBusy(false); }
  }

  if (employee && manager && !employee.roles.includes("MANAGER")) return <AccessScreen message="Acesso exclusivo do gerente." href={landingPath(employee.roles)} action="Minha área" />;
  const canSeeOperations = employee && landingPath(employee.roles) === "/operacao";
  const actions: WorkspaceAction[] = [
    { id: "cash-shift", defaultSize: { width: 480, height: 600 }, title: "Turno do caixa", group: "Caixa", icon: <Wallet />, content: () => <CashShiftPanel /> },
    { id: "history", defaultSize: { width: 520, height: 460 }, title: "Comandas fechadas", group: manager ? "Caixa" : "Atendimento", icon: <ReceiptText />, content: () => <ClosedTabsPanel /> },
    { id: "lookup", defaultSize: { width: 420, height: 340 }, title: "Consultar e fechar comandas", group: manager ? "Caixa" : "Atendimento", icon: <Search />, content: () => <CashShiftGate compact>{error && <p role="alert">{error}</p>}<Lookup busy={busy} refreshing={refreshing} tabs={tabs} onLoad={load} /></CashShiftGate> },
    { id: "products", defaultSize: { width: 480, height: 460 }, title: "Produtos", group: "Disponibilidade", icon: <Package />, content: () => <AvailabilityPanel initialKind="products" /> },
    { id: "ingredients", defaultSize: { width: 460, height: 460 }, title: "Ingredientes", group: "Disponibilidade", icon: <Package />, content: () => <AvailabilityPanel initialKind="ingredients" /> },
    { id: "count", defaultSize: { width: 260, height: 180 }, title: "Quantidade de comandas", group: "Informações", icon: <ReceiptText />, content: () => <section className="dashboard-metrics"><article><span>Comandas abertas</span><strong>{tabs ? String(tabs.length).padStart(2, "0") : "—"}</strong><p>{refreshing ? "Atualizando…" : "Disponíveis para fechamento"}</p></article></section> },
    { id: "methods", defaultSize: { width: 300, height: 160 }, title: "Formas de pagamento", group: "Informações", icon: <CreditCard />, content: () => <p className="checkout-empty">Dinheiro, Pix, cartão de débito e cartão de crédito.</p> },
  ];

  if (manager) {
    const tools = managerActions();
    actions.unshift(...tools.filter((action) => action.group === "Gestão"));
    actions.push(...tools.filter((action) => action.group !== "Gestão"));
  }

  return (
    <main className="rms-dashboard checkout-dashboard workspace-page" data-theme={theme}>
      {(manager || hasCashShift) && (refreshing || busy) && progressHost && createPortal(
        <div className="rms-refresh-progress" role="progressbar" aria-label="Atualizando caixa" />, progressHost,
      )}
      {navbarHost && createPortal(<div className="workspace-navbar-tools">
        <div className="workspace-navbar-title">{manager ? <LayoutDashboard aria-hidden="true" /> : <CreditCard aria-hidden="true" />}<h1>{manager ? "Gerente" : "Caixa"}</h1><span>{!manager && !hasCashShift ? "Abertura de turno" : "Área de trabalho"}</span></div>
        <Button variant="ghost" size="icon" aria-label={manager ? "Atualizar painel do gerente" : "Atualizar comandas"} title={manager ? "Atualizar painel do gerente" : "Atualizar comandas"} disabled={refreshing || busy} aria-busy={refreshing} onClick={() => { setRefreshing(true); setError(""); setAttempt((current) => current + 1); if (manager) void Promise.all([refreshReception(), refreshStock()]).catch((cause) => setError(errorMessage(cause))); }}><RefreshCw className={refreshing ? "animate-spin" : ""} /></Button>
      </div>, navbarHost)}
      {employee ? <Workspace key={employee.id} storageKey={`rms-workspace:${manager ? "gerente" : "caixa"}:${employee.id}:v1`} legacyStorageKeys={manager ? [`rms-workspace:clientes:${employee.id}:v1`] : []} sidebarLabel={manager ? "Ferramentas do gerente" : "Ações do caixa"} actions={actions} panelAliases={{ tabs: "lookup" }} theme={theme} modalAction={manager || hasCashShift ? modalAction : null} onModalAction={(id) => { setModalAction(id); if (!id) setError(""); }}
        sidebarFooter={<>{manager && <nav className="manager-area-links" aria-label="Acessar áreas"><Link href="/operacao/caixa">Caixa</Link><Link href="/operacao/portaria">Portaria</Link><Link href="/operacao/garcom">Garçom</Link><Link href="/operacao/bar">Bar</Link><Link href="/operacao/cozinha">Cozinha</Link><Link href="/operacao/estoque">Estoque</Link></nav>}{canSeeOperations && <Link className="workspace-other-operations" href="/operacao"><LayoutDashboard />Outras operações</Link>}<div className="dashboard-sidebar-profile"><span>{employee.name.slice(0, 1).toUpperCase()}</span><div>{employee.name}<small>Layout salvo neste navegador</small></div></div></>}
        heading={<>{error && <p className="checkout-message" role="alert">{error}</p>}</>}
      /> : <div className="dashboard-main"><h1>{manager ? "Gerente" : "Caixa"}</h1><p role="status">{error || "Carregando área de trabalho…"}</p></div>}
      <Dialog.Root open={!!statement && (manager || hasCashShift)} onOpenChange={(open) => { if (!open && !paying) setStatement(undefined); }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="checkout-modal-backdrop" />
          <Dialog.Popup className="rms-dashboard checkout-modal checkout-payment-modal" data-theme={theme}>
            <div className="checkout-modal-header"><div><p className="dashboard-eyebrow">Pagamento e fechamento</p></div><Dialog.Close render={<Button variant="ghost" size="icon" disabled={paying} aria-label="Fechar consulta" />}><X /></Dialog.Close></div>
            <Dialog.Description className="sr-only">Confira o consumo e escolha a forma de pagamento para finalizar.</Dialog.Description>
            {statement && <CashShiftGate compact><TabCheckout canCancel key={statement.openedAt + statement.number} title={<Dialog.Title>Comanda <strong>{statement.number}</strong>{statement.customerName && " · " + statement.customerName}</Dialog.Title>} statement={statement} onBusyChange={setPaying} onPaid={() => {

              setStatement(undefined);
              setTabs((rows) => rows?.filter((tab) => tab.number !== statement.number));
            }} /></CashShiftGate>}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}


function Lookup({ busy, refreshing, tabs, onLoad }: { busy: boolean; refreshing: boolean; tabs: { number: string }[] | undefined; onLoad: (number: string) => Promise<void> }) {
  const [number, setNumber] = useState("");
  const id = useId();
  const visibleTabs = tabs?.filter((tab) => tab.number.includes(number));
  return <div><form className="workspace-lookup" onSubmit={(event) => { event.preventDefault(); void onLoad(number); }}>
    <p>Consulte o consumo e confira o valor antes de fechar.</p>
    <Label htmlFor={id}>Número da comanda</Label>
    <div className="closed-tabs-search-input"><Input id={id} value={number} onChange={(event) => setNumber(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" pattern="[0-9]{1,6}" maxLength={6} placeholder="Ex.: 02" required />
    <Button type="submit" variant="ghost" size="icon" aria-label={busy ? "Consultando comanda" : "Consultar comanda"} title="Consultar comanda" aria-busy={busy} disabled={busy || !number}><Search aria-hidden="true" className={busy ? "animate-pulse" : ""} /></Button></div>
  </form>
    <section className="checkout-open-tabs" aria-label="Comandas abertas">
      <h3 className="checkout-open-tabs-heading">Comandas abertas</h3>
      {!tabs && <p role="status">{refreshing ? "Carregando comandas…" : "Não foi possível carregar. Use atualizar."}</p>}
      {tabs && visibleTabs?.length === 0 && <p className="checkout-empty">{number ? "Nenhuma comanda encontrada." : "Nenhuma comanda aberta."}</p>}
      <div className="checkout-tab-grid">{visibleTabs?.map((tab) => <button type="button" key={tab.number} disabled={busy} onClick={() => void onLoad(tab.number)} aria-label={"Consultar comanda " + tab.number}><span>Comanda</span><strong>{tab.number.padStart(2, "0")}</strong><span>Consultar<ArrowRight /></span></button>)}</div>
    </section>
  </div>;
}
