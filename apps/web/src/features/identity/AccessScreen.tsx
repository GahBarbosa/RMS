"use client";

import Link from "next/link";
import { useTheme } from "./ThemeChoice";
import "./identity.css";

export function AccessScreen({ message, href, action }: {
  message: string;
  href?: string;
  action?: string;
}) {
  const theme = useTheme();

  return (
    <main className="ri-shell ri-login" data-theme={theme}>
      <aside className="ri-hero" aria-hidden="true" />
      <section className="ri-login-content">

        <h1>Acesso</h1>
        <p role="status">{message}</p>
        {href && <Link className="ri-primary ri-access-link" href={href}>{action}</Link>}
      </section>
    </main>
  );
}
