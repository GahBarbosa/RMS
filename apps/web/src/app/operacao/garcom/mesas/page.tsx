"use client";

import { createPortal } from "react-dom";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getTables } from "@/features/orders/service-sessions.api";
import type { RestaurantTable } from "@/features/orders/types";

export default function WaiterTablesPage() {
  const [tables, setTables] = useState<RestaurantTable[]>();
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(true);
  const [progressHost, setProgressHost] = useState<HTMLElement | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const frame = requestAnimationFrame(() => setProgressHost(document.getElementById("rms-progress-host")));
    getTables().then((data) => {
      if (active) setTables(data);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Falha ao carregar as mesas.");
    }).finally(() => {
      if (active) setRefreshing(false);
    });

    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [attempt]);


  const tablesBySector = Object.groupBy(tables ?? [], (table) => table.sector);

  return (
    <main className="ops-page waiter-tables-page">
      {refreshing && progressHost && createPortal(
        <div className="rms-refresh-progress" role="progressbar" aria-label="Atualizando mesas" />,
        progressHost,
      )}
      <div className="waiter-content">
        <header className="ops-header">
          <h1>Mesas</h1>
          <button type="button" className="waiter-refresh" aria-label="Atualizar mesas" title="Atualizar mesas" disabled={refreshing} aria-busy={refreshing} onClick={() => {
            setRefreshing(true);
            setError("");
            setAttempt((current) => current + 1);
          }}><span className="waiter-refresh-icon" aria-hidden="true" /></button>
        </header>
        {error && <p role="alert" className="ops-error">{error}</p>}
        {!tables && !error && <p role="status">Carregando mesas…</p>}
        {tables?.length === 0 && <p>Nenhuma mesa cadastrada.</p>}
        <div className="waiter-list waiter-tables">
          {Object.entries(tablesBySector).map(([sector, sectorTables]) => (
            <details open key={sector} className="waiter-table-sector">
              <summary>{sector}</summary>
              <div className="waiter-table-grid">
                {sectorTables?.map((table) => table.status === "OCCUPIED" ? (
                  <Link key={table.id} className="waiter-table-toggle" data-status="OCCUPIED"
                    aria-label={`Mesa ${table.name}, ocupada`}
                    href={`/operacao/garcom/mesas/${encodeURIComponent(table.id)}`}>
                    {table.name}
                  </Link>
                ) : (
                  <span key={table.id} className="waiter-table-toggle" data-status="FREE">
                    <span className="sr-only">Mesa livre </span>{table.name}
                  </span>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>
    </main>
  );
}
