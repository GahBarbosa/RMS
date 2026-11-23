"use client";

import { useState } from "react";
import { TabCheckout, errorMessage, type Statement } from "@/features/checkout/TabCheckout";
import { apiRequest } from "@/features/identity/identity-api";
import { useTheme } from "@/features/identity/ThemeChoice";

export default function WaiterCheckoutPage() {
  const theme = useTheme();
  const [statement, setStatement] = useState<Statement>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(number: string) {
    setStatement(undefined);

    setError("");
    setBusy(true);
    try {
      setStatement(await apiRequest<Statement>(`checkout/${encodeURIComponent(number)}`));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ri-shell" data-theme={theme}>
      <div className="ri-content waiter-content">
        <h1>Finalizar comanda</h1>
        {error && <p role="alert">{error}</p>}

        {!statement && <form className="ri-form" onSubmit={(event) => {
          event.preventDefault();
          void load(String(new FormData(event.currentTarget).get("number")));
        }}>
          <label htmlFor="checkout-tab">Número da comanda</label>
          <input id="checkout-tab" name="number" inputMode="numeric" pattern="[0-9]{1,6}" maxLength={6} required />
          <button className="ri-primary" disabled={busy}>Consultar comanda</button>
        </form>}
        {statement && (
          <>
            <button type="button" className="ri-secondary" onClick={() => setStatement(undefined)}>
              Consultar outra comanda
            </button>
            <TabCheckout key={statement.number} statement={statement} onPaid={() => {
              setStatement(undefined);

            }} />
          </>
        )}
      </div>
    </main>
  );
}
