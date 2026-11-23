"use client";
import Link from "next/link";
import { useTheme } from "@/features/identity/ThemeChoice";
import { AvailabilityPanel } from "@/features/checkout/AvailabilityPanel";
import "../../dashboard.css";
import "../checkout.css";
import "./availability.css";

export default function AvailabilityPage() {
  const theme = useTheme();
  return <main className="rms-dashboard checkout-dashboard" data-theme={theme}>
    <aside className="dashboard-sidebar"><nav><Link href="/operacao/caixa">Voltar ao caixa</Link></nav></aside>
    <div className="dashboard-main"><header className="dashboard-heading"><div><p className="dashboard-eyebrow">Controle de vendas</p><h1>Disponibilidade</h1></div></header><AvailabilityPanel /></div>
  </main>;
}
