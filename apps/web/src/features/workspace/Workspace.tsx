"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowDown, ArrowUp, GripVertical, LayoutDashboard, Plus, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sidebar, SidebarProvider, SidebarHeader, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarMenuAction, SidebarTrigger } from "@/components/ui/sidebar";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { defaultLayoutPreferences, parseLayoutPreferences, type LayoutPreferences } from "./layout-preferences";
import { type PanelSize } from "./panel-sizes";
import { addPanel, parseLayout, readWorkspaceStorage, type WorkspaceLayout } from "./layout-storage";
import { PanelFormatControl } from "./PanelFormatControl";
import { normalizeFormat, placePanels, type PanelFormat } from "./panel-formats";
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
  const geometryPrefix = preferences.independent ? "independent:" + preferences.columns + ":" : "uniform:" + preferences.columns + ":";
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
  const placements = placePanels(layout.panels, preferences.independent ? formats : {}, preferences.columns);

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
  function groupSizes(key: string, sizes: Record<string, number>) {
    // Read the latest value so resize events cannot restore a panel just removed elsewhere.
    let latest = snapshot;
    try { latest = localStorage.getItem(storageKey) ?? snapshot; } catch {}
    const current = parseLayout(latest, allowed, panelAliases);
    if (current.panels.join("|") !== layout.panels.join("|")) return;
    const scopedKey = geometryPrefix + key;
    if (JSON.stringify(current.sizes[scopedKey]) !== JSON.stringify(sizes)) save({ ...current, sizes: { ...current.sizes, [scopedKey]: sizes } });
  }
  function panel(id: string) {
    const action = actions.find((entry) => entry.id === id)!;
    const index = layout.panels.indexOf(id);
    return <article className="workspace-panel" aria-label={action.title} onDragOver={(event) => { if (event.dataTransfer.types.includes(dragType)) event.preventDefault(); }} onDrop={(event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const after = event.clientX > rect.left + rect.width / 2;
      drop(event, after ? layout.panels[index + 1] : id);
    }}>
      <header className="workspace-panel-header" draggable onDragStart={(event) => startDrag(event, id)} onDragEnd={() => setDragging(false)} title="Arraste para antes ou depois de outra janela">
        <span><GripVertical />{action.title}</span>
        <div onDragStart={(event) => { event.preventDefault(); event.stopPropagation(); }}>
          {preferences.independent && <PanelFormatControl title={action.title} columns={preferences.columns} format={normalizeFormat(formats[id], preferences.columns)} onPreview={(format) => setPreview(format ? { id, format } : null)} onCommit={(format) => save({ ...layout, formats: { ...layout.formats, [id]: format } })} />}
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
      <section className={`workspace-dropzone ${dragging ? "workspace-dragging" : ""}`} aria-label="Área de trabalho" onDragOver={(event) => { if (event.dataTransfer.types.includes(dragType)) event.preventDefault(); }} onDrop={(event) => drop(event)}>
        {!layout.panels.length ? <Empty className="workspace-empty"><EmptyHeader><EmptyMedia><LayoutDashboard /></EmptyMedia><EmptyTitle>Sua área de trabalho</EmptyTitle><EmptyDescription>Arraste ações do menu para cá ou use o botão + para fixá-las. Um clique na ação abre apenas o modal.</EmptyDescription></EmptyHeader></Empty> :
          <div className="workspace-grid" style={{ gridTemplateColumns: `repeat(${preferences.columns}, minmax(0, 1fr))` }}>
            {placements.map(({ id, row, column, columns, rows }) => <div key={id} className={`workspace-grid-cell ${preview?.id === id ? "workspace-format-editing" : ""}`} style={{ gridColumn: `${column} / span ${columns}`, gridRow: `${row} / span ${rows}` }}>
              <ResizablePanelGroup key={geometryPrefix + id + columns + rows} orientation="horizontal" defaultLayout={layout.sizes[geometryPrefix + "width:" + id]} onLayoutChanged={(sizes) => groupSizes("width:" + id, sizes)}>
                <ResizablePanel id={id} defaultSize="100%" minSize="40%">
                  <ResizablePanelGroup orientation="vertical" defaultLayout={layout.sizes[geometryPrefix + "height:" + id]} onLayoutChanged={(sizes) => groupSizes("height:" + id, sizes)}>
                    <ResizablePanel id={id + "-content"} defaultSize="100%" minSize={140}>{panel(id)}</ResizablePanel>
                    <ResizableHandle disabled={!preferences.independent} withHandle aria-label={`Redimensionar altura de ${id}`} />
                    <ResizablePanel id={id + "-space"} defaultSize="0%" minSize={0} />
                  </ResizablePanelGroup>
                </ResizablePanel>
                <ResizableHandle disabled={!preferences.independent} withHandle aria-label={`Redimensionar largura de ${id}`} />
                <ResizablePanel id={id + "-width-space"} defaultSize="0%" minSize={0} />
              </ResizablePanelGroup>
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
          <label className="workspace-size-option"><input type="radio" name="workspace-sizing" checked={preferences.independent} onChange={() => savePreferences({ ...preferences, independent: true })} /><span>Independentes<small>Cada janela começa em 1:1. Escolha o formato ou segure o ícone e arraste para ocupar mais células.</small></span></label>
          <label className="workspace-size-option"><input type="radio" name="workspace-sizing" checked={!preferences.independent} onChange={() => savePreferences({ ...preferences, independent: false })} /><span>Uniformes por linha<small>Todas as janelas ocupam uma célula. Seus formatos individuais ficam guardados para quando voltar ao modo independente.</small></span></label>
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
