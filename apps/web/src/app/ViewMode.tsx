"use client";

import { DemoProvider, DemoNotice } from "@/features/demo/DemoProvider";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState, useEffect, type ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "@/features/feedback/feedback.css";
import { identityRequest } from "@/features/identity/identity-api";
import { useTheme } from "@/features/identity/ThemeChoice";

import { PaletteChoice, PaletteRoot } from "@/features/appearance/PaletteChoice";
import "@/features/appearance/palette.css";

const routes: Record<string, [label: string, parent?: string]> = {
  "/": ["Projeto RMS"],
  "/login": ["Entrar", "/"],
  "/operacao": ["Operação"],
  "/operacao/garcom": ["Garçom", "/operacao"],
  "/operacao/garcom/mesas": ["Mesas e comandas", "/operacao/garcom"],
  "/operacao/garcom/comandas": ["Finalizar comanda", "/operacao/garcom"],
  "/operacao/preparo": ["Fila de preparo", "/operacao/garcom"],
  "/operacao/bar": ["Bar", "/operacao"],
  "/operacao/cozinha": ["Cozinha", "/operacao"],
  "/operacao/portaria": ["Portaria", "/operacao"],
  "/operacao/caixa": ["Caixa", "/operacao"],
  "/operacao/gerente": ["Gerente", "/operacao"],
  "/operacao/estoque": ["Estoque", "/operacao"],
  "/pedidos": ["Pedidos", "/operacao/garcom"],
  "/pedidos/novo": ["Novo pedido", "/operacao/garcom"],
};

function Navigation({ back = false }: { back?: boolean }) {
  const pathname = usePathname();
  const [label, parent] = routes[pathname] ?? (pathname.startsWith("/operacao/garcom/mesas/") ? ["Comandas", "/operacao/garcom/mesas"] : ["Página atual", "/operacao"]);
  if (back) {
    return parent && <Link className="rms-back" href={parent} aria-label="Voltar" title="Voltar">←</Link>;
  }

  const ancestors: { href: string; label: string }[] = [];
  let href = parent;
  while (href) {
    const [title, previous] = routes[href];
    ancestors.unshift({ href, label: title });
    href = previous;
  }

  return (
    <nav className="rms-breadcrumb" aria-label="Caminho da página">
      <ol>
        {ancestors.map((entry) => <li key={entry.href}><Link href={entry.href}>{entry.label}</Link></li>)}
        <li aria-current="page">{label}</li>
      </ol>
    </nav>
  );
}

function Logout() {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (pathname === "/login" || pathname === "/") return null;

  return (
    <>
      <button type="button" className="rms-logout" disabled={busy} onClick={async (event) => {
        const menu = event.currentTarget.closest("details");
        setBusy(true);
        setError("");
        try {
          await identityRequest("logout", "POST");
          if (menu) menu.open = false;
          router.replace("/login");
          router.refresh();
        } catch {
          setError("Não foi possível encerrar a sessão.");
        } finally {
          setBusy(false);
        }
      }}>{busy ? "Saindo…" : "Sair"}</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export default function ViewMode({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const preference = localStorage.getItem("rms-view-mode");
    if (preference === "mobile") {
      const frame = requestAnimationFrame(() => setMobile(true));
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  function selectMode(next: boolean) {
    localStorage.setItem("rms-view-mode", next ? "mobile" : "responsive");
    setMobile(next);
  }

  return (
    <DemoProvider><TooltipProvider>
      <Toaster closeButton position="top-right" offset={96} richColors={false} visibleToasts={5} />
      <PaletteRoot />
      <header className="rms-topbar" data-theme={theme}>
        <nav className="rms-navbar" aria-label="Navegação principal" data-theme={theme}>
          <div className="rms-navbar-context"><Suspense><Navigation back /></Suspense><div id="rms-navbar-workspace" /></div>
        <details className="rms-menu">
          <summary aria-label="Configurações" title="Configurações">
            <span className="rms-menu-icon" aria-hidden="true" />
          </summary>
          <div className="rms-menu-panel">
            <span>Visualização</span>
            <div className="ri-theme" role="group" aria-label="Modo de visualização">
              <button type="button" aria-label="Mobile" title="Mobile" aria-pressed={mobile} onClick={() => selectMode(true)}><span className="rms-icon-phone" aria-hidden="true" /></button>
              <button type="button" aria-label="Desktop" title="Desktop" aria-pressed={!mobile} onClick={() => selectMode(false)}><span className="rms-icon-monitor" aria-hidden="true" /></button>
            </div>
            <PaletteChoice />
            <Suspense><Logout /></Suspense>
          </div>
        </details>
        <Link href="/" className="rms-navbar-brand" aria-label="RMS · página inicial"><span aria-hidden="true" />RMS</Link>
        </nav>
        <Suspense><Navigation /></Suspense>
        <DemoNotice />
        <div id="rms-progress-host" />
      </header>
      <div className="rms-viewport" data-mobile={mobile} data-theme={theme}>
        {children}
      </div>
    </TooltipProvider></DemoProvider>
  );
}
