"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { identityRequest, type Employee } from "@/features/identity/identity-api";
import "../[area]/operations.css";
import "./waiter.css";

export default function WaiterLayout({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<"loading" | "allowed" | "denied" | "login">("loading");

  useEffect(() => {
    let active = true;
    identityRequest<Employee>("me").then(({ roles }) => {
      if (active) setAccess(roles.includes("WAITER") || roles.includes("MANAGER") ? "allowed" : "denied");
    }).catch(() => {
      if (active) setAccess("login");
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      <div hidden={access !== "allowed"} style={{ display: access === "allowed" ? "contents" : "none" }}>
        {children}
      </div>
      {access === "denied" && <AccessScreen message="Seu perfil não tem acesso ao Garçom." href="/operacao" action="Voltar à operação" />}
      {access === "login" && <AccessScreen message="Entre para acessar o Garçom." href="/login" action="Entrar" />}
      {access === "loading" && <AccessScreen message="Verificando acesso…" />}
    </>
  );
}
