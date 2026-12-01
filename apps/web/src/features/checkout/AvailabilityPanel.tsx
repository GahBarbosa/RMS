"use client";
import { useEffect, useId, useState } from "react";
import { ChevronDown, Power, PowerOff, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/features/identity/identity-api";
import { errorMessage } from "./TabCheckout";
type Availability = {
  products: { id: string; name: string; active: boolean; available: boolean; blockedBy: string[] }[];
  ingredients: { id: string; name: string; active: boolean; productCount: number }[];
};

export function AvailabilityPanel({ initialKind = "products" }: { initialKind?: "products" | "ingredients" }) {
  const [data, setData] = useState<Availability>();
  const kind = initialKind;
  const accordionName = useId();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<Availability>("checkout/availability").then((rows) => {
      if (active) setData(rows);
    }).catch((cause: unknown) => {
      if (active) setError(errorMessage(cause));
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [attempt]);

  async function toggle(id: string, active: boolean) {
    setBusy(true); setError("");
    try {
      await apiRequest(`checkout/availability/${kind}/${encodeURIComponent(id)}`, "PATCH", { active });

      setData(await apiRequest<Availability>("checkout/availability"));
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  const entries = data?.[kind].filter((entry) => entry.name.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")));
  return (
    <div className="availability-tool">
      <div className="availability-tool-controls">
        <p className="availability-tool-description">{kind === "products" ? "Consulte a situação dos produtos e ative ou desative a venda." : "Consulte a situação dos ingredientes e ative ou desative seu uso."}</p>
        <Button variant="ghost" size="icon" aria-label="Atualizar disponibilidade" disabled={busy} onClick={() => { setBusy(true); setError(""); setAttempt((current) => current + 1); }}><RefreshCw className={busy ? "animate-spin" : ""} /></Button>
      </div>
        {error && <p role="alert">{error}</p>}

        <div className="checkout-filter"><Search aria-hidden="true" /><Input aria-label="Buscar por nome" placeholder="Buscar por nome" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <section className="availability-list" aria-label={kind === "products" ? "Disponibilidade de produtos" : "Disponibilidade de ingredientes"} aria-busy={busy}>
          {!data && <p className="checkout-empty">{busy ? "Carregando catálogo…" : "Atualize para tentar novamente."}</p>}
          {entries?.length === 0 && <p className="checkout-empty">Nenhum resultado encontrado.</p>}
          {data && [true, false].map((active) => {
            const group = entries?.filter((entry) => entry.active === active) ?? [];
            return <details className="availability-group" data-active={active} key={String(active)} name={accordionName} open={active}>
              <summary className="availability-group-header"><h2>{active ? "Ativos" : "Inativos"}</h2><span>{group.length}</span><ChevronDown size={15} strokeWidth={1.5} aria-hidden="true" /></summary>
              {!group.length && <p className="availability-group-empty">{search ? "Nenhum resultado neste grupo." : active ? "Nenhum item ativo." : "Nenhum item inativo."}</p>}
              {group.map((entry) => <article key={entry.id} data-active={entry.active}>
                <div><h3>{entry.name}</h3><p>{"blockedBy" in entry ? [!entry.active ? "Produto desativado" : entry.available ? "Disponível para venda" : "Venda bloqueada por insumo", entry.blockedBy.length ? `Ingrediente indisponível: ${entry.blockedBy.join(", ")}` : ""].filter(Boolean).join(" · ") : `${entry.productCount} produto(s) vinculado(s)`}</p></div>
                <span className="availability-status" data-blocked={"available" in entry && entry.active && !entry.available}>{entry.active ? "available" in entry && !entry.available ? "Bloqueado por insumo" : "Ativo" : "Inativo"}</span>
                <Button variant="ghost" size="icon" className="availability-toggle" disabled={busy} title={`${entry.active ? "Desativar" : "Ativar"} ${entry.name}`} aria-label={`${entry.active ? "Desativar" : "Ativar"} ${entry.name}`} onClick={() => void toggle(entry.id, !entry.active)}>{entry.active ? <PowerOff size={18} strokeWidth={1.5} aria-hidden="true" /> : <Power size={18} strokeWidth={1.5} aria-hidden="true" />}</Button>
              </article>)}
            </details>;
          })}
        </section>
    </div>
  );
}
