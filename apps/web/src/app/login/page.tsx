"use client";

import "@/features/identity/identity.css";
import { useDemo } from "@/features/demo/DemoProvider";
import { roleNames } from "@/features/identity/identity-api";
import { useTheme } from "@/features/identity/ThemeChoice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { landingPath } from "@/features/identity/operation-areas";
import { identityRequest, type Employee } from "@/features/identity/identity-api";

export default function LoginPage() {
  const router = useRouter();
  const demo = useDemo();
  const theme = useTheme();
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <main data-theme={theme} className="ri-shell ri-login">
      <aside className="ri-hero">
        <p>Do salão à cozinha.</p>
      </aside>
      <section className="ri-login-content">

        <h1>{demo.mode === 'demo' ? 'Explore o RMS' : 'Entrar'}</h1>
        <p>{demo.mode === 'demo' ? 'Escolha uma função para conhecer o sistema.' : 'Acesse sua área de trabalho.'}</p>
        {demo.mode === 'loading' && <p role="status">Verificando ambiente…</p>}
        {demo.mode === 'error' && <p role="alert">Não foi possível consultar o ambiente. Recarregue a página para tentar novamente.</p>}
        {demo.error && <p role="alert">{demo.error}</p>}
        {demo.mode === 'demo' && <>
          <div className="demo-login-notice"><strong>AMBIENTE DE DEMONSTRAÇÃO · NESTE NAVEGADOR</strong><p>Usuários, clientes e pedidos são fictícios. A entrada não exige senha. As alterações ficam salvas neste navegador e não são compartilhadas entre dispositivos.</p><p>Não use para operação real nem informe dados pessoais reais. O caixa demonstrativo já possui um turno aberto para explorar os recebimentos.</p></div>
          <div className="demo-profiles" aria-label="Perfis de demonstração">{demo.employees.map((profile) => <button key={profile.id} type="button" disabled={busy} onClick={async () => {
            if (busy) return; setBusy(true); setError('');
            try { await identityRequest('demo-login', 'POST', { employeeId: profile.id }); const employee = await identityRequest<Employee>('me'); router.replace(landingPath(employee.roles)); }
            catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha ao entrar na demonstração.'); }
            finally { setBusy(false); }
          }}><span>{profile.name}<small>{profile.roles.map((role) => roleNames[role]).join(' · ')}</small></span><span aria-hidden="true">→</span></button>)}</div>
          {error && <p role="alert">{error}</p>}
        </>}
        {demo.mode === 'normal' && <form className="ri-form" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            await identityRequest("login", "POST", { username: data.get("username"), password: data.get("password") });
            const employee = await identityRequest<Employee>("me");
            router.replace(landingPath(employee.roles));
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Falha ao entrar.");
          } finally {
            setBusy(false);
          }
        }}>
          <Label htmlFor="username">Usuário</Label>
          <Input id="username" name="username" autoComplete="username" required />
          <Label htmlFor="password">Senha</Label>
          <div className="ri-password">
            <Input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required />
            <Button variant="ghost" type="button" onClick={() => setVisible(!visible)}>{visible ? "Ocultar" : "Mostrar"}</Button>
          </div>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" className="ri-primary" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</Button>
        </form>}
      </section>
    </main>
  );
}
