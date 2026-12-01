"use client";

import { MenuPanel } from "@/features/menu/MenuPanel";
import Link from "next/link";
import { StartAttendanceButton } from "@/features/orders/StartAttendanceButton";
import { BookOpen, CalendarDays, DoorOpen, Users, TableProperties, Wine, ChefHat, Utensils } from "lucide-react";
import type { WorkspaceAction } from "@/features/workspace/Workspace";
import { stockActions } from "@/features/stock/StockPanels";
import { CustomersPanel } from "@/features/customers/CustomersPanel";
import { CustomerAccounts } from "@/features/customers/CustomerAccounts";
import { OpenTabPanel, CloseTabPanel, ReceptionTablesPanel } from "@/features/reception/ReceptionTools";
import { CalendarPanel } from "@/features/reception/CalendarPanel";
import { OperationPanel } from "./OperationPanel";
import { CashDrawersPanel } from "./CashDrawersPanel";
import { ManageTeamPanel } from "./TeamPanel";
import "@/app/operacao/portaria/reception.css";
import "./management.css";

export function managerActions(): WorkspaceAction[] {
  return [
    { id: "menu", title: "Cardápio", group: "Gestão", defaultSize: { width: 640, height: 680 }, icon: <BookOpen />, content: () => <MenuPanel /> },
    { id: "cash-drawers", title: "Gavetas de caixa", defaultSize: { width: 520, height: 620 }, group: "Gestão", icon: <TableProperties />, content: () => <CashDrawersPanel /> },
    { id: "accounts", title: "Clientes e contas a receber", group: "Gestão", icon: <Users />, content: () => <CustomerAccounts /> },
    { id: "team", title: "Cadastro de equipe", defaultSize: { width: 560, height: 640 }, group: "Gestão", icon: <Users />, content: () => <ManageTeamPanel /> },
    { id: "customers", title: "Cadastro de clientes", group: "Portaria", icon: <Users />, content: () => <CustomersPanel /> },
    { id: "open", title: "Abrir comanda", group: "Portaria", icon: <DoorOpen />, content: () => <OpenTabPanel /> },
    { id: "close", title: "Encerrar comanda", group: "Portaria", icon: <DoorOpen />, content: () => <CloseTabPanel /> },
    { id: "tables", title: "Situação das mesas", group: "Portaria", icon: <TableProperties />, content: () => <ReceptionTablesPanel /> },
    { id: "calendar", title: "Agenda", group: "Portaria", icon: <CalendarDays />, content: () => <CalendarPanel /> },
    ...stockActions(),
    { id: "bar", title: "Produção do bar", group: "Produção", icon: <Wine />, content: () => <OperationPanel area="bar" embedded /> },
    { id: "kitchen", title: "Produção da cozinha", group: "Produção", icon: <ChefHat />, content: () => <OperationPanel area="cozinha" embedded /> },
    { id: "waiter", title: "Atendimento do garçom", group: "Atendimento", icon: <Utensils />, content: () => <nav className="manager-waiter-actions"><StartAttendanceButton>Iniciar atendimento</StartAttendanceButton><Link href="/operacao/garcom/mesas">Mesas e comandas</Link><Link href="/operacao/preparo">Acompanhar preparo</Link><Link href="/operacao/garcom/comandas">Finalizar comanda avulsa</Link></nav> },
  ];
}
