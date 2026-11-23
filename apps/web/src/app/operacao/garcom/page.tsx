"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowUpRight, Plus, LayoutGrid, CookingPot, ReceiptText, UtensilsCrossed } from "lucide-react";
import { StartAttendanceButton } from "@/features/orders/StartAttendanceButton";

const shortcuts = [
  { href: "/operacao/garcom/mesas", title: "Mesas e comandas", detail: "Consulte o consumo e acompanhe cada mesa.", icon: LayoutGrid },
  { href: "/operacao/preparo", title: "Fila de preparo", detail: "Acompanhe a produção e cancele itens ainda na fila.", icon: CookingPot },
];

export default function WaiterPage() {
  const [navbar, setNavbar] = useState<HTMLElement | null>(null);
  useEffect(() => { const frame = requestAnimationFrame(() => setNavbar(document.getElementById("rms-navbar-workspace"))); return () => cancelAnimationFrame(frame); }, []);
  const title = <div className="waiter-home-title"><UtensilsCrossed size={19} strokeWidth={1.5} /><h1>Garçom</h1></div>;
  return (
    <main className="ops-page waiter-home">
      {navbar ? createPortal(title, navbar) : title}
      <div className="waiter-home-content">
        <header className="waiter-home-heading"><span>Atendimento</span><h2>Pronto para atender.</h2><p>Pedidos, mesas e preparo. Tudo ao seu alcance.</p></header>
        <nav className="waiter-home-actions" aria-label="Ações do garçom">
          <StartAttendanceButton className="waiter-home-start">
            <span className="waiter-home-start-top"><Plus size={26} strokeWidth={1.25} /><ArrowUpRight size={20} strokeWidth={1.5} /></span>
            <span className="waiter-home-action-copy"><strong>Iniciar atendimento</strong><span>Escolha a comanda e lance um novo pedido.</span></span>
            <span className="waiter-home-start-footer">Novo pedido <span aria-hidden="true">→</span></span>
          </StartAttendanceButton>
          <div className="waiter-home-followup"><span className="waiter-home-label">Durante o atendimento</span>
            {shortcuts.map(({ href, title, detail, icon: Icon }) => <Link key={href} href={href} className="waiter-home-action"><Icon size={23} strokeWidth={1.25} /><span className="waiter-home-action-copy"><strong>{title}</strong><span>{detail}</span></span><ArrowUpRight size={17} strokeWidth={1.5} /></Link>)}
          </div>
          <Link href="/operacao/garcom/comandas" className="waiter-home-close"><ReceiptText size={22} strokeWidth={1.25} /><span className="waiter-home-action-copy"><strong>Finalizar comanda</strong><span>Consulte pelo número e registre o pagamento, mesmo sem mesa vinculada.</span></span><ArrowUpRight size={18} strokeWidth={1.5} /></Link>
        </nav>
      </div>
    </main>
  );
}
