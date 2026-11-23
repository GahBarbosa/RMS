"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LayoutDashboard, Package, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/features/workspace/Workspace";
import { identityRequest, type Employee } from "@/features/identity/identity-api";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { landingPath } from "@/features/identity/operation-areas";
import { useTheme } from "@/features/identity/ThemeChoice";
import { stockActions } from "@/features/stock/StockPanels";
import { refreshStock, useStock } from "@/features/stock/stock-store";
import "../dashboard.css";
import "../caixa/checkout.css";

export default function StockPage() {
  const [employee, setEmployee] = useState<Employee>(), [error, setError] = useState("");
  const theme = useTheme();
  useEffect(() => { let active = true; identityRequest<Employee>("me").then((current) => { if (active) setEmployee(current); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Falha no acesso."); }); return () => { active = false; }; }, []);
  if (!employee) return <AccessScreen message={error || "Carregando estoque…"} href={error ? "/login" : undefined} action="Entrar" />;
  if (!employee.roles.includes("STOCK") && !employee.roles.includes("MANAGER")) return <AccessScreen message="Seu perfil não tem acesso ao estoque." href={landingPath(employee.roles)} action="Minha área" />;
  return <StockWorkspace employee={employee} theme={theme} />;
}
function StockWorkspace({ employee, theme }: { employee: Employee; theme: string }) {
  const [modal, setModal] = useState<string | null>(null);
  const [hosts, setHosts] = useState<{ navbar: HTMLElement | null; progress: HTMLElement | null }>({ navbar: null, progress: null });
  const { loading } = useStock();
  useEffect(() => { const frame = requestAnimationFrame(() => setHosts({ navbar: document.getElementById("rms-navbar-workspace"), progress: document.getElementById("rms-progress-host") })); return () => cancelAnimationFrame(frame); }, []);
  return <main className="rms-dashboard workspace-page" data-theme={theme}>
    {hosts.navbar && createPortal(<div className="workspace-navbar-tools"><div className="workspace-navbar-title"><Package aria-hidden="true" /><h1>Estoque</h1><span>Área de trabalho</span></div><Button variant="ghost" size="icon" aria-label="Atualizar estoque" disabled={loading} onClick={() => void refreshStock()}><RefreshCw className={loading ? "animate-spin" : ""} /></Button></div>, hosts.navbar)}
    {loading && hosts.progress && createPortal(<div className="rms-refresh-progress" role="progressbar" aria-label="Atualizando estoque" />, hosts.progress)}
    <Workspace key={employee.id} storageKey={`rms-workspace:estoque:${employee.id}:v1`} actions={stockActions()} theme={theme} sidebarLabel="Ferramentas de estoque" heading={null} modalAction={modal} onModalAction={setModal} sidebarFooter={<>{employee.roles.includes("MANAGER") && <Link href="/operacao/gerente" className="workspace-other-operations"><LayoutDashboard />Painel do gerente</Link>}<div className="dashboard-sidebar-profile"><span>{employee.name[0]?.toUpperCase()}</span><div>{employee.name}<small>Layout salvo neste navegador</small></div></div></>} />
  </main>;
}
