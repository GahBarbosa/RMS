"use client";

import Link from "next/link";
import { StartAttendanceButton } from "@/features/orders/StartAttendanceButton";
import Image from "next/image";
import { OperationsLink } from "@/features/identity/OperationsLink";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/features/identity/identity-api";
import "@/app/operacao/[area]/operations.css";

const areas = {
  preparo: { path: "waiter", title: "Fila de preparo" },
  bar: { path: "bar", title: "Bar" },
  cozinha: { path: "kitchen", title: "Cozinha" },
} as const;

import { WaiterQueue } from "@/features/production/WaiterQueue";
import { KdsBoard } from "@/features/production/KdsBoard";
import type { ProductionItem as Item } from "@/features/production/production-rules";
function ProductionItem({ item, grouped = false }: { item: Item; grouped?: boolean }) {
  return <article className="ops-card" data-status={item.status} data-canceled={Boolean(item.canceledAt)}>
    <div className="ops-meta">{!grouped && <>Mesa {item.table} · </>}Comanda {item.tab}</div>
    {item.canceledAt && <div className="kds-canceled-band">Cancelado · {new Date(item.canceledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>}
    <div className="kds-product-heading"><h2>{item.quantity}× {item.name}</h2>{item.image && <Image src={item.image} alt="" width={64} height={64} unoptimized className="kds-product-image" />}</div>
    <p>{item.canceledAt ? item.cancellationReason || "Item cancelado" : item.status === "READY" ? "Pronto" : item.status === "PREPARING" ? "Preparando" : "Na fila"}{!item.canceledAt && item.completedAt && <> · Concluído às <time dateTime={item.completedAt}>{new Date(item.completedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</time></>}</p>
    {(item.variant || item.container) && <p>{[item.variant, item.container].filter(Boolean).join(" · ")}</p>}
    {item.ingredients.map((entry) => <p key={entry.action + entry.name}>
      {entry.action === "REMOVE" ? `Sem ${entry.name}` : `+ ${entry.quantity}× ${entry.name} por unidade`}
    </p>)}
    {item.modifiers.map((modifier) => <p key={modifier}>{modifier}</p>)}
    {item.notes && <p><strong>{item.notes}</strong></p>}
  </article>;
}

export function OperationPanel({ area, embedded = false }: { area: string; embedded?: boolean }) {
  const config = Object.hasOwn(areas, area) ? areas[area as keyof typeof areas] : undefined;
  const endpoint = config ? `operations/${config.path}` : "";
  const [rows, setRows] = useState<Item[]>([]);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refreshRef = useRef<() => void>(() => {});
  const [refreshing, setRefreshing] = useState(false);
  const mutation = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    if (!endpoint) return;
    let active = true;
    let refreshing = false;
    async function refresh() {
      if (refreshing || pending.current) return;
      const version = mutation.current;
      refreshing = true;
      setRefreshing(true);
      try {
        const data = await apiRequest<Item[]>(endpoint);
        if (active && version === mutation.current) { setRows(data); setLastUpdated(new Date().toISOString()); setLoaded(true); setLoadError(""); }
      } catch (error) {
        if (active && version === mutation.current) {

          setLoadError(error instanceof Error ? error.message : "Falha ao carregar.");
        }
      } finally {
        refreshing = false;
        if (active) setRefreshing(false);
      }
    }
    refreshRef.current = () => { void refresh(); };
    void refresh();
    const interval = setInterval(() => void refresh(), 4000);
    return () => { active = false; clearInterval(interval); };
  }, [endpoint]);

  async function mutate(path: string, method: string, body?: object) {
    if (pending.current) return false;
    pending.current = true;
    mutation.current++;
    setBusy(true);
    setActionError("");
    try {
      await apiRequest(path, method, body);
      setRows(await apiRequest<Item[]>(endpoint));
      setLastUpdated(new Date().toISOString());
      return true;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Falha ao salvar.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const perform = (suffix: string, method: string, body?: object) => mutate(endpoint + suffix, method, body);

  if (area === "bar" || area === "cozinha") return <>
    {(loadError || actionError) && <p role="alert" className="ops-error">{loadError || actionError}</p>}
    <KdsBoard lastUpdated={lastUpdated} busy={busy} perform={perform} area={area} items={rows} loading={!loaded && !loadError} refreshing={refreshing || busy} refresh={() => refreshRef.current()} embedded={embedded} renderItem={(item) => <ProductionItem item={item} grouped />} />
  </>;
  return <section className={embedded ? "ops-page manager-embedded-operation" : "ops-page"}>
    {!embedded && <header className="ops-header">
      <div>{area === "preparo" ? <Link href="/operacao/garcom">← Garçom</Link> : <OperationsLink />}<h1>{config?.title ?? "Área indisponível"}</h1></div>
      {loaded && area === "preparo" && <StartAttendanceButton className="ops-cta">Novo pedido</StartAttendanceButton>}
    </header>}
    {(loadError || actionError) && <p role="alert" className="ops-error">{loadError || actionError}</p>}
    {!loaded && loadError && <Link href="/login">Entrar com outra conta</Link>}
    {!loaded && !loadError && <p role="status">Carregando fila…</p>}
    {loaded && !rows.length && <p>Nenhum item na fila ou em preparo.</p>}
    <WaiterQueue items={rows} busy={busy} renderItem={(item) => <ProductionItem item={item} />} cancel={(item, reason) => mutate(`checkout/${item.tab}/items/${item.id}/cancel`, "POST", { reason })} />
  </section>;
}
