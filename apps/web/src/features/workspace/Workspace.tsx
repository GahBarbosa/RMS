"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowDown, ArrowUp, GripVertical, LayoutDashboard, Plus, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sidebar, SidebarProvider, SidebarHeader, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarMenuAction, SidebarTrigger } from "@/components/ui/sidebar";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { PanelResizeHandle } from "./PanelResizeHandle";
import { placeSizedPanels } from "./workspace-geometry";
import { defaultLayoutPreferences, parseLayoutPreferences, type LayoutPreferences } from "./layout-preferences";
import { type PanelSize } from "./panel-sizes";
import { applyPanelFormat, addPanel, parseLayout, readWorkspaceStorage, type WorkspaceLayout } from "./layout-storage";
import { PanelFormatControl } from "./PanelFormatControl";
import { normalizeFormat, type PanelFormat } from "./panel-formats";
import "./workspace.css";

export type WorkspaceAction = { id: string; title: string; group: string; icon: ReactNode; defaultSize?: PanelSize; content: () => ReactNode };
const eventName = "rms-workspace-changed";
const dragType = "application/x-rms-workspace";
const subscribe = (callback: () => void) => {
  window.addEventListener(eventName, callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener(eventName, callback); window.removeEventListener("storage", callback); };
};

export function Workspace({ storageKey, legacyStorageKeys = [], actions, panelAliases = {}, theme, sidebarLabel = "Ações do caixa", sidebarFooter, heading, modalAction, onModalAction }: {
  storageKey: string; legacyStorageKeys?: readonly string[]; actions: WorkspaceAction[]; panelAliases?: Readonly<Record<string, string>>; theme: string; sidebarLabel?: string; sidebarFooter?: ReactNode; heading: ReactNode;
  modalAction: string | null; onModalAction: (id: string | null) => void;
}) {
  const legacyKeySnapshot = JSON.stringify(legacyStorageKeys);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preferencesMemory, setPreferencesMemory] = useState(JSON.stringify(defaultLayoutPreferences));
  const [preferencesStorageError, setPreferencesStorageError] = useState(false);
  const preferencesSnapshot = useSyncExternalStore(subscribe, useCallback(() => {
    if (preferencesStorageError) return preferencesMemory;
    try { return readWorkspaceStorage(localStorage, storageKey, JSON.parse(legacyKeySnapshot) as string[], ":preferences") ?? preferencesMemory; }
    catch { return preferencesMemory; }
  }, [storageKey, legacyKeySnapshot, preferencesMemory, preferencesStorageError]), () => JSON.stringify(defaultLayoutPreferences));
  const preferences = parseLayoutPreferences(preferencesSnapshot);
  const [sidebarMemory, setSidebarMemory] = useState(true);
  const [memory, setMemory] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const snapshot = useSyncExternalStore(subscribe, useCallback(() => {
    if (storageError) return memory;
    try { return readWorkspaceStorage(localStorage, storageKey, JSON.parse(legacyKeySnapshot) as string[]) ?? memory; } catch { return memory; }
  }, [storageKey, legacyKeySnapshot, memory, storageError]), () => null);
  const sidebarSetting = useSyncExternalStore(subscribe, useCallback(() => {
    try { return readWorkspaceStorage(localStorage, storageKey, JSON.parse(legacyKeySnapshot) as string[], ":sidebar") ?? (sidebarMemory ? "expanded" : "collapsed"); }
    catch { return sidebarMemory ? "expanded" : "collapsed"; }
  }, [storageKey, legacyKeySnapshot, sidebarMemory]), () => "expanded");
  const allowed = actions.map(({ id }) => id);
  const layout = parseLayout(snapshot, allowed, panelAliases);
  const modal = actions.find(({ id }) => id === modalAction);
  const [preview, setPreview] = useState<{ id: string; format: PanelFormat } | null>(null);
  const formats = { ...layout.formats, ...(preview ? { [preview.id]: preview.format } : {}) };
  const canvas = useRef<HTMLElement | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(0);
  const [resizePreview, setResizePreview] = useState<{ id: string; size: PanelSize } | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const measure = () => setCanvasWidth(Math.round(element.getBoundingClientRect().width));
    const frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);
  const availableWidth = canvasWidth || 960;
  const effectiveColumns = canvasWidth > 0 && canvasWidth < 600 ? 1 : preferences.columns;
  const dimensions = { ...layout.dimensions, ...(resizePreview ? { [resizePreview.id]: resizePreview.size } : {}) };
  if (preview) delete dimensions[preview.id];
  const placements = placeSizedPanels(layout.panels, { width: availableWidth, columns: effectiveColumns, independent: preferences.independent || preview !== null, uniformSize: !preferences.independent && resizePreview ? resizePreview.size : layout.uniformSize, formats, dimensions, defaults: Object.fromEntries(actions.filter((action) => action.defaultSize).map((action) => [action.id, action.defaultSize!])), legacy: layout.sizes });

  function savePreferences(next: LayoutPreferences) {
    const value = JSON.stringify(next);
    setPreferencesMemory(value);
    try { localStorage.setItem(storageKey + ":preferences", value); } catch { setPreferencesStorageError(true); }
    window.dispatchEvent(new Event(eventName));
  }
  function save(next: WorkspaceLayout) {
    const value = JSON.stringify(next);
    setMemory(value);
    try { localStorage.setItem(storageKey, value); } catch { setStorageError(true); }
    window.dispatchEvent(new Event(eventName));
  }
  function pin(id: string, before?: string) { save(addPanel(layout, id, allowed, before)); }
  function move(id: string, direction: -1 | 1) {
    const panels = [...layout.panels];
    const index = panels.indexOf(id);
    const target = index + direction;
    if (target < 0 || target >= panels.length) return;
    [panels[index], panels[target]] = [panels[target], panels[index]];
    save({ ...layout, panels });
  }
  function startDrag(event: React.DragEvent, id: string) {
    event.dataTransfer.setData(dragType, id);
    event.dataTransfer.effectAllowed = "move";
    setDragging(true);
  }
  function drop(event: React.DragEvent, before?: string) {
    event.preventDefault(); event.stopPropagation(); setDragging(false);
    const id = event.dataTransfer.getData(dragType);
    if (allowed.includes(id)) pin(id, before);
  }
  function resizePanel(id: string, size: PanelSize) {
    let latest = snapshot;
    try { latest = localStorage.getItem(storageKey) ?? snapshot; } catch {}
    const current = parseLayout(latest, allowed, panelAliases);
    if (current.panels.includes(id)) save(preferences.independent ? { ...current, dimensions: { ...current.dimensions, [id]: size } } : { ...current, uniformSize: size });
  }
  function changeFormat(id: string, format: PanelFormat) {
    if (!preferences.independent) savePreferences({ ...preferences, independent: true });
    save(applyPanelFormat(layout, id, format));
  }
  function panel(id: string) {
    const action = actions.find((entry) => entry.id === id)!;
    const index = layout.panels.indexOf(id);
    return <article id={`workspace-panel-${id}`} className="workspace-panel" aria-label={action.title} onDragOver={(event) => { if (event.dataTransfer.types.includes(dragType)) event.preventDefault(); }} onDrop={(event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const after = event.clientY > rect.top + Math.min(rect.height / 2, 26);
      drop(event, after ? layout.panels[index + 1] : id);
    }}>
      <header className="workspace-panel-header" draggable onDragStart={(event) => startDrag(event, id)} onDragEnd={() => setDragging(false)} title="Arraste para antes ou depois de outra janela">
        <span><GripVertical />{action.title}</span>
        <div onDragStart={(event) => { event.preventDefault(); event.stopPropagation(); }}>
          <PanelFormatControl title={action.title} columns={preferences.columns} format={normalizeFormat(formats[id])} onPreview={(format) => setPreview(format ? { id, format } : null)} onCommit={(format) => changeFormat(id, format)} />
          <Button variant="ghost" size="icon" aria-label={`Mover ${action.title} antes`} disabled={index === 0} onClick={() => move(id, -1)}><ArrowUp /></Button>
          <Button variant="ghost" size="icon" aria-label={`Mover ${action.title} depois`} disabled={index === layout.panels.length - 1} onClick={() => move(id, 1)}><ArrowDown /></Button>
          <Button variant="ghost" size="icon" aria-label={`Remover ${action.title} da área de trabalho`} onClick={() => save({ ...layout, panels: layout.panels.filter((entry) => entry !== id) })}><X /></Button>
        </div>
      </header><div className="workspace-panel-content">{action.content()}</div>
    </article>;
  }
  return <SidebarProvider className="workspace-shell" style={{ "--sidebar-width": "224px", "--sidebar-width-icon": "48px" } as React.CSSProperties}
    open={sidebarSetting !== "collapsed"} onOpenChange={(open) => {
      setSidebarMemory(open);
      try { localStorage.setItem(storageKey + ":sidebar", open ? "expanded" : "collapsed"); } catch {}
      window.dispatchEvent(new Event(eventName));
    }}>
    <Sidebar side="right" collapsible="icon" className="workspace-shadcn-sidebar" aria-label={sidebarLabel}>
      <SidebarHeader className="workspace-sidebar-heading"><span className="workspace-sidebar-title">Ferramentas</span><div className="workspace-sidebar-controls">
        <Button variant="ghost" size="icon" aria-label="Configurar área de trabalho" title="Configurar área de trabalho" onClick={() => setSettingsOpen(true)}><SlidersHorizontal /></Button>
        <SidebarTrigger aria-label="Expandir ou recolher ferramentas" title="Expandir ou recolher ferramentas" />
      </div></SidebarHeader>
      <SidebarContent>
        <p className="workspace-sidebar-hint">Clique para abrir. Arraste para fixar.</p>
        {[...new Set(actions.map(({ group }) => group))].map((group) => <SidebarGroup key={group}>
          <SidebarGroupLabel>{group}</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>
            {actions.filter((action) => action.group === group).map((action) => <SidebarMenuItem key={action.id}>
              <SidebarMenuButton tooltip={{ children: action.title, side: "left" }} draggable onDragStart={(event) => startDrag(event, action.id)} onDragEnd={() => setDragging(false)} onClick={() => onModalAction(action.id)}>
                {action.icon}<span>{action.title}</span>
              </SidebarMenuButton>
              <SidebarMenuAction aria-label={`Fixar ${action.title} na área de trabalho`} title="Fixar na área de trabalho" disabled={layout.panels.includes(action.id)} onClick={() => pin(action.id)}><Plus /></SidebarMenuAction>
            </SidebarMenuItem>)}
          </SidebarMenu></SidebarGroupContent>
        </SidebarGroup>)}
      </SidebarContent>
      <SidebarFooter className="workspace-sidebar-footer">{sidebarFooter}</SidebarFooter>
    </Sidebar>
    <div className="dashboard-main">
      <SidebarTrigger className="workspace-mobile-trigger" aria-label="Abrir ferramentas" />
      {heading}
      {(storageError || preferencesStorageError) && <p role="status">O navegador bloqueou o salvamento. O layout ficará disponível apenas nesta sessão.</p>}
      <section ref={canvas} className={`workspace-dropzone ${dragging ? "workspace-dragging" : ""}`} aria-label="Área de trabalho" onDragOver={(event) => { if (event.dataTransfer.types.includes(dragType)) event.preventDefault(); }} onDrop={(event) => drop(event)}>
        {!layout.panels.length ? <Empty className="workspace-empty"><EmptyHeader><EmptyMedia><LayoutDashboard /></EmptyMedia><EmptyTitle>Sua área de trabalho</EmptyTitle><EmptyDescription>Arraste ações do menu para cá ou use o botão + para fixá-las. Um clique na ação abre apenas o modal.</EmptyDescription></EmptyHeader></Empty> :
          <div className="workspace-grid" style={{ gridTemplateColumns: `repeat(${effectiveColumns}, minmax(0, 1fr))` }}>
            {placements.map(({ id, row, column, columns, rows, width, height }) => <div key={id} className={`workspace-grid-cell ${preview?.id === id ? "workspace-format-editing" : ""}`} style={{ gridColumn: `${column} / span ${columns}`, gridRow: `${row} / span ${rows}`, width: `min(100%, ${width}px)`, height }}>
              {panel(id)}
              {(["width", "height"] as const).map((axis) => <PanelResizeHandle key={axis} id={id} title={actions.find((action) => action.id === id)!.title} axis={axis} size={{ width, height }} availableWidth={availableWidth} onPreview={(size) => setResizePreview(size ? { id, size } : null)} onCommit={(size) => resizePanel(id, size)} />)}
            </div>)}
          </div>}


      </section>
    </div>
    <Dialog.Root open={settingsOpen} onOpenChange={setSettingsOpen}>
      <Dialog.Portal><Dialog.Backdrop className="checkout-modal-backdrop" /><Dialog.Popup className="rms-dashboard checkout-modal workspace-settings-dialog" data-theme={theme}>
        <div className="checkout-modal-header"><Dialog.Title>Área de trabalho</Dialog.Title><Dialog.Close render={<Button variant="ghost" size="icon" aria-label="Fechar configurações" />}><X /></Dialog.Close></div>
        <Dialog.Description className="checkout-modal-description">Escolha como organizar suas janelas. As preferências são salvas neste navegador.</Dialog.Description>
        <fieldset className="workspace-layout-options"><legend>Janelas por linha</legend><div className="workspace-column-options">
          {[1, 2, 3, 4].map((count) => <label key={count}><input type="radio" name="workspace-columns" checked={preferences.columns === count} onChange={() => savePreferences({ ...preferences, columns: count })} /><span>{count}</span></label>)}
        </div></fieldset>
        <fieldset className="workspace-layout-options"><legend>Tamanho das janelas</legend>
          <label className="workspace-size-option"><input type="radio" name="workspace-sizing" checked={preferences.independent} onChange={() => savePreferences({ ...preferences, independent: true })} /><span>Independentes<small>Arraste as bordas para ajustar largura e altura. Escolha formatos no botão de cada janela; as outras janelas se reorganizam.</small></span></label>
          <label className="workspace-size-option"><input type="radio" name="workspace-sizing" checked={!preferences.independent} onChange={() => savePreferences({ ...preferences, independent: false })} /><span>Uniformes por linha<small>As bordas ajustam todas as janelas ao mesmo tamanho. Escolher um formato individual ativa o modo independente; os tamanhos individuais ficam guardados.</small></span></label>
        </fieldset>
        <Dialog.Close render={<Button variant="ghost" className="workspace-settings-done" />}>Concluir</Dialog.Close>
      </Dialog.Popup></Dialog.Portal>
    </Dialog.Root>
    <Dialog.Root open={!!modal} onOpenChange={(open) => { if (!open) onModalAction(null); }}>
      <Dialog.Portal><Dialog.Backdrop className="checkout-modal-backdrop" /><Dialog.Popup className="rms-dashboard checkout-modal workspace-modal" data-theme={theme}>
        <div className="checkout-modal-header"><Dialog.Title>{modal?.title}</Dialog.Title><Dialog.Close render={<Button variant="ghost" size="icon" aria-label="Fechar ação" />}><X /></Dialog.Close></div>
        <Dialog.Description className="checkout-modal-description">Uso rápido. Esta ação não será adicionada à área de trabalho.</Dialog.Description>
        <div className="workspace-modal-content">{modal?.content()}</div>
      </Dialog.Popup></Dialog.Portal>
    </Dialog.Root>
  </SidebarProvider>;
}
