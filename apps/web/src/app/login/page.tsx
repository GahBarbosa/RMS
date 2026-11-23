"use client";

import "@/features/identity/identity.css";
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

        <h1>Entrar</h1>
        <p>Acesse sua área de trabalho.</p>
        <form className="ri-form" onSubmit={async (event) => {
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
        </form>
      </section>
    </main>
  );
}
