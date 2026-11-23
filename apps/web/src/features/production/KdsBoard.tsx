"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ChefHat, Wine, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { createPortal } from "react-dom";
import { groupProduction, type ProductionItem } from "./production-rules";
import { useProductionSound } from "./use-production-sound";
import { KdsTicket } from "./KdsTicket";
import "./production.css";
export function KdsBoard({ area, items, loading, refreshing, refresh, renderItem, embedded, busy, perform, lastUpdated }: { lastUpdated: string | null; area: string; items: ProductionItem[]; loading: boolean; refreshing: boolean; refresh: () => void; renderItem: (item: ProductionItem) => ReactNode; embedded: boolean; busy: boolean; perform: (suffix: string, method: string, body: object) => Promise<boolean> }) {
  const sound = useProductionSound(area, items, lastUpdated !== null);
  const [filter, setFilter] = useState("active");
  const [now, setNow] = useState(() => Date.now());
  const [hosts, setHosts] = useState<{ navbar: HTMLElement | null; progress: HTMLElement | null }>({ navbar: null, progress: null });
  useEffect(() => { const frame = requestAnimationFrame(() => setHosts({ navbar: document.getElementById("rms-navbar-workspace"), progress: document.getElementById("rms-progress-host") })); const timer = setInterval(() => setNow(Date.now()), 30000); return () => { cancelAnimationFrame(frame); clearInterval(timer); }; }, []);
  const groups = groupProduction(items).filter((group) => filter === "all" || (filter === "ready" ? group.items.some((item) => !item.canceledAt) && group.items.filter((item) => !item.canceledAt).every((item) => item.status === "READY") : group.items.some((item) => item.canceledAt || item.status !== "READY")));
  const title = <div className="kds-title">{area === "bar" ? <Wine size={20} /> : <ChefHat size={20} />}<h1>{area === "bar" ? "Bar" : "Cozinha"}</h1><span className="kds-last-update">{lastUpdated ? <>Atualizado <time dateTime={lastUpdated}>{new Date(lastUpdated).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time></> : "Aguardando atualização"}</span><button type="button" title="Atualizar pedidos" aria-label="Atualizar pedidos" disabled={refreshing} onClick={refresh}><RefreshCw size={18} className={refreshing ? "animate-spin" : ""} /></button></div>;
  return <section className="kds">
    {!embedded && hosts.navbar ? createPortal(title, hosts.navbar) : title}
    {!embedded && refreshing && hosts.progress && createPortal(<div className="rms-refresh-progress" role="progressbar" aria-label="Atualizando pedidos" />, hosts.progress)}
    <header className="kds-toolbar">
      <div className="kds-tabs" aria-label="Filtrar pedidos">{[["active", "Em produção"], ["ready", "Prontos"], ["all", "Todos"]].map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
      <button className="kds-sound-toggle" type="button" aria-label={sound.muted || !sound.ready ? "Ativar som" : "Silenciar avisos"} title={sound.muted ? "Som silenciado" : !sound.ready ? "Toque para ativar os avisos sonoros" : "Silenciar avisos"} aria-pressed={!sound.muted && sound.ready} onClick={sound.toggle}>{sound.muted || !sound.ready ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
    </header>
    <div className="kds-summary"><span>{groups.length} {groups.length === 1 ? "pedido" : "pedidos"}</span><span>Toque: iniciar / concluir · segure: preparo parcial</span></div>
    {loading ? <p role="status">Carregando pedidos…</p> : !groups.length ? <div className="kds-empty"><ChefHat size={32} /><h2>{filter === "ready" ? "Nenhum pedido pronto" : "Fila em dia"}</h2><p>Os pedidos enviados para esta estação aparecem aqui automaticamente.</p></div> : <div className="kds-board">{groups.map((group) => <KdsTicket key={group.id} group={group} now={now} busy={busy} perform={perform} renderItem={renderItem} />)}</div>}
  </section>;
}
