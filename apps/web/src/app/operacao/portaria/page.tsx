"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, DoorOpen, History, LayoutDashboard, ReceiptText, RefreshCw, Users, TableProperties } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Workspace, type WorkspaceAction } from "@/features/workspace/Workspace";
import { identityRequest, type Employee } from "@/features/identity/identity-api";
import { landingPath } from "@/features/identity/operation-areas";
import { useTheme } from "@/features/identity/ThemeChoice";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { ClosedTabsPanel } from "@/features/checkout/ClosedTabsPanel";
import { errorMessage } from "@/features/checkout/TabCheckout";
import { refreshReception } from "@/features/reception/refresh";
import { CustomersPanel } from "@/features/customers/CustomersPanel";
import { CalendarPanel } from "@/features/reception/CalendarPanel";
import { CloseTabPanel, OpenTabPanel, ReceptionTablesPanel } from "@/features/reception/ReceptionTools";
import "../dashboard.css";
import "../caixa/checkout.css";
import "./reception.css";

export default function ReceptionPage() {
  const theme = useTheme();
  const [employee, setEmployee] = useState<Employee>();
  const [error, setError] = useState("");
  const [navbar, setNavbar] = useState<HTMLElement | null>(null);
  const [modalAction, setModalAction] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [progressHost, setProgressHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    const frame = requestAnimationFrame(() => {
      setNavbar(document.getElementById("rms-navbar-workspace"));
      setProgressHost(document.getElementById("rms-progress-host"));
    });
    identityRequest<Employee>("me").then((current) => {
      if (active) setEmployee(current);
    }).catch((cause: unknown) => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, []);

  if (!employee) return <AccessScreen message={error || "Carregando portaria…"} href={error ? "/login" : undefined} action="Entrar" />;
  if (!employee.roles.includes("RECEPTION") && !employee.roles.includes("MANAGER")) return <AccessScreen message="Seu perfil não tem acesso à portaria." href={landingPath(employee.roles)} action="Minha área" />;
  const actions: WorkspaceAction[] = [
    { id: "customers", title: "Clientes", group: "Atendimento", icon: <Users />, content: () => <CustomersPanel /> },
    { id: "open", defaultSize: { width: 400, height: 400 }, title: "Abrir comanda", group: "Atendimento", icon: <DoorOpen />, content: () => <OpenTabPanel /> },
    { id: "close", defaultSize: { width: 440, height: 380 }, title: "Consultar e fechar comanda", group: "Atendimento", icon: <ReceiptText />, content: () => <CloseTabPanel /> },
    { id: "history", defaultSize: { width: 520, height: 460 }, title: "Fechadas e reativação", group: "Atendimento", icon: <History />, content: () => <ClosedTabsPanel /> },
    { id: "tables", defaultSize: { width: 480, height: 380 }, title: "Situação das mesas", group: "Salão", icon: <TableProperties />, content: () => <ReceptionTablesPanel /> },
    { id: "calendar", defaultSize: { width: 560, height: 560 }, title: "Agenda", group: "Agenda", icon: <CalendarDays />, content: () => <CalendarPanel /> },
  ];
  return <main className="rms-dashboard checkout-dashboard workspace-page reception-page" data-theme={theme}>
    {refreshing && progressHost && createPortal(<div className="rms-refresh-progress" role="progressbar" aria-label="Atualizando portaria" />, progressHost)}
    {navbar && createPortal(<div className="workspace-navbar-tools">
      <div className="workspace-navbar-title"><DoorOpen aria-hidden="true" /><h1>Portaria</h1><span>Área de trabalho</span></div>
      <Button variant="ghost" size="icon" aria-label="Atualizar portaria" disabled={refreshing} onClick={async () => {
        setRefreshing(true);
        try {
          await identityRequest<Employee>("me");
          await refreshReception();
          window.dispatchEvent(new Event("rms-tabs-closed"));
          setError("");
        } catch (cause) { setError(errorMessage(cause)); }
        finally { setRefreshing(false); }
      }}><RefreshCw className={refreshing ? "animate-spin" : ""} /></Button>
    </div>, navbar)}
    <Workspace key={employee.id} storageKey={"rms-workspace:portaria:" + employee.id + ":v1"} actions={actions} panelAliases={{ reservations: "calendar", appointments: "calendar", events: "calendar" }} sidebarLabel="Ações da portaria" theme={theme}
      modalAction={modalAction} onModalAction={setModalAction}
      heading={error && <p role="alert">{error}</p>}
      sidebarFooter={<>{landingPath(employee.roles) === "/operacao" && <Link className="workspace-other-operations" href="/operacao"><LayoutDashboard />Outras operações</Link>}
        <div className="dashboard-sidebar-profile"><span>{employee.name[0]?.toUpperCase()}</span><div>{employee.name}<small>Layout salvo neste navegador</small></div></div></>}
    />
  </main>;
}
