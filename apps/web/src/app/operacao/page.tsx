"use client";

import "@/features/identity/identity.css";
import "./dashboard.css";
import "@/features/workspace/workspace.css";
import { SidebarProvider, Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger } from "@/components/ui/sidebar";
import { ArrowUpRight, LayoutDashboard, Users, Utensils, Wine, ChefHat, Package, CreditCard, DoorOpen, ArrowRight } from "lucide-react";
import { useTheme } from "@/features/identity/ThemeChoice";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { areas, landingPath } from "@/features/identity/operation-areas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { identityRequest, roleNames, type Employee } from "@/features/identity/identity-api";

export default function OperationsPage() {
  const router = useRouter();
  const theme = useTheme();
  const [employee, setEmployee] = useState<Employee>();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    identityRequest<Employee>("me").then(async (current) => {
      if (!active) return;
      const destination = landingPath(current.roles);
      if (destination !== "/operacao") {
        router.replace(destination);
        return;
      }
      setEmployee(current);
      if (current.roles.includes("MANAGER")) {
        const list = await identityRequest<Employee[]>("employees");
        if (active) setEmployees(list);
      }
    }).catch((cause: Error) => {
      if (active) setError(cause.message);
    });
    return () => { active = false; };
  }, [router]);

  if (!employee) return <AccessScreen message={error || "Carregando acesso…"} href={error ? "/login" : undefined} action="Entrar" />;
  const manager = employee.roles.includes("MANAGER");

  const availableAreas = areas.filter(({ role }) => manager || employee.roles.includes(role));
  const icons = { caixa: CreditCard, portaria: DoorOpen, garcom: Utensils, bar: Wine, cozinha: ChefHat, estoque: Package };

  return (
    <main data-theme={theme} className="rms-dashboard dashboard-with-sidebar">
      <SidebarProvider className="workspace-shell dashboard-shell" style={{ "--sidebar-width": "224px", "--sidebar-width-icon": "48px" } as React.CSSProperties}>
      <Sidebar side="right" collapsible="icon" className="workspace-shadcn-sidebar" aria-label="Navegação de operações">
        <SidebarHeader className="workspace-sidebar-heading"><span className="workspace-sidebar-title">RMS</span><SidebarTrigger aria-label="Expandir ou recolher navegação" title="Expandir ou recolher navegação" /></SidebarHeader>
        <SidebarContent><SidebarGroup><SidebarGroupLabel>Operações</SidebarGroupLabel><SidebarMenu>
          <SidebarMenuItem><SidebarMenuButton render={<Link href="/operacao" />} tooltip="Visão geral" isActive><LayoutDashboard /><span>Visão geral</span></SidebarMenuButton></SidebarMenuItem>
          {availableAreas.map(({ path, role }) => {
            const Icon = icons[path]; const label = path === "estoque" ? "Estoque" : roleNames[role];
            return <SidebarMenuItem key={path}><SidebarMenuButton render={<Link href={`/operacao/${path}`} />} tooltip={label}><Icon /><span>{label}</span></SidebarMenuButton></SidebarMenuItem>;
          })}
          {manager && <SidebarMenuItem><SidebarMenuButton render={<Link href="/operacao/gerente" />} tooltip="Painel do gerente"><Users /><span>Painel do gerente</span></SidebarMenuButton></SidebarMenuItem>}
        </SidebarMenu></SidebarGroup></SidebarContent>
        <SidebarFooter className="workspace-sidebar-footer"><div className="dashboard-sidebar-profile"><span>{employee.name.slice(0, 1).toUpperCase()}</span><div>{employee.name}<small>{employee.roles.map((role) => roleNames[role]).join(" · ")}</small></div></div></SidebarFooter>
      </Sidebar>
      <div className="dashboard-main">
        <SidebarTrigger className="workspace-mobile-trigger" aria-label="Abrir navegação" />
        <header className="dashboard-heading">
          <div><p className="dashboard-eyebrow">Seu restaurante, em um só lugar</p><h1>Visão geral</h1><p>Olá, {employee.name}. O que vamos cuidar agora?</p></div>
        </header>
        <section className="dashboard-metrics" aria-label="Resumo de acesso">
          <article><span>Áreas disponíveis<LayoutDashboard /></span><strong>{availableAreas.length.toString().padStart(2, "0")}</strong><p>Operações ao seu alcance</p></article>
          {manager && <article><span>Equipe cadastrada<Users /></span><strong>{employees.length.toString().padStart(2, "0")}</strong><p>Funcionários com acesso ao RMS</p></article>}
          <article><span>Seu acesso<DoorOpen /></span><strong className="dashboard-access">{manager ? "Gerente" : "Operador"}</strong><p>{manager ? "Gestão de todas as operações" : "Áreas conforme suas permissões"}</p></article>
        </section>
        <section className="dashboard-actions">
          <div className="dashboard-section-heading"><div><p className="dashboard-eyebrow">No dia a dia</p><h2>Ações rápidas</h2></div><span>Escolha uma operação para começar</span></div>
          <div className="dashboard-action-grid">
            {manager && <Link href="/operacao/gerente" className="dashboard-action"><div className="dashboard-action-top"><Users /><ArrowUpRight /></div><h3>Painel do gerente</h3><p>Personalize seu painel com ferramentas de todas as áreas.</p><span>Abrir painel<ArrowRight /></span></Link>}
            {availableAreas.map(({ role, path, description }) => {
              const Icon = icons[path];
              return <Link key={path} className="dashboard-action" href={`/operacao/${path}`}><div className="dashboard-action-top"><Icon /><ArrowUpRight /></div><h3>{path === "estoque" ? "Gerenciar estoque" : { caixa: "Abrir o caixa", portaria: "Gerenciar comandas", garcom: "Atender mesas", bar: "Acompanhar o bar", cozinha: "Acompanhar a cozinha" }[path]}</h3><p>{description}</p><span>Acessar {path === "estoque" ? "estoque" : roleNames[role].toLowerCase()}<ArrowRight /></span></Link>;
            })}
          </div>
        </section>
        {error && <p role="alert">{error}</p>}
      </div>
      </SidebarProvider>
    </main>
  );
}
