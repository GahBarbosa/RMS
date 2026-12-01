"use client";
import { useEffect, useRef, useState } from 'react';
import { BookOpen, Plus, Pencil, RefreshCw, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/features/identity/identity-api';
import { centsFromInput } from '@/features/checkout/payment-input';
import './menu.css';
type Named = { id: string; name: string };
type Option = Named & { priceDeltaInCents: number };
type Group = Named & { minSelections: number; maxSelections: number; options: Option[] };
type Link = { ingredientId: string; standard: boolean; removable: boolean; addonInCents: number | null };
type Product = Named & { description: string | null; image: string; priceInCents: number; categoryId: string; station: 'KITCHEN' | 'BAR'; active: boolean; variants: Option[]; containers: Named[]; ingredients: Link[]; modifierGroups: Group[] };
type Catalog = { products: Product[]; categories: Named[]; ingredients: (Named & { active: boolean })[]; containers: Named[]; modifierGroups: Group[] };
type Kind = 'products' | 'categories' | 'ingredients' | 'containers' | 'modifierGroups';
const titles: Record<Kind, string> = { products: 'Produtos', categories: 'Categorias', ingredients: 'Ingredientes', containers: 'Recipientes', modifierGroups: 'Modificadores' };
type Draft = { id: string; name: string; description: string; image: string; price: string; categoryId: string; station: 'KITCHEN' | 'BAR'; active: boolean; variants: { id: string; name: string; price: string }[]; containerIds: string[]; ingredients: (Omit<Link, 'addonInCents'> & { addon: boolean; price: string })[]; modifierGroupIds: string[]; minSelections: number; maxSelections: number; options: { id: string; name: string; price: string }[] };
const moneyInput = (value: number) => (value / 100).toFixed(2).replace('.', ',');
function makeDraft(catalog: Catalog, value?: Named, kind?: Kind): Draft {
  const p = kind === 'products' ? value as Product | undefined : undefined;
  const g = kind === 'modifierGroups' ? value as Group | undefined : undefined;
  return { id: value?.id ?? crypto.randomUUID(), name: value?.name ?? '', description: p?.description ?? '', image: p?.image ?? '', price: moneyInput(p?.priceInCents ?? 0), categoryId: p?.categoryId ?? catalog.categories[0]?.id ?? '', station: p?.station ?? 'KITCHEN', active: p?.active ?? true, variants: (p?.variants ?? []).map((o) => ({ id: o.id, name: o.name, price: moneyInput(o.priceDeltaInCents) })), containerIds: p?.containers.map((c) => c.id) ?? [], ingredients: p?.ingredients.map((i) => ({ ...i, addon: i.addonInCents !== null, price: moneyInput(i.addonInCents ?? 0) })) ?? [], modifierGroupIds: p?.modifierGroups.map((g) => g.id) ?? [], minSelections: g?.minSelections ?? 0, maxSelections: g?.maxSelections ?? 1, options: (g?.options ?? []).map((o) => ({ id: o.id, name: o.name, price: moneyInput(o.priceDeltaInCents) })) };
}
function amount(value: string) { const cents = centsFromInput(value); if (cents === null || cents < 0 || cents > 2147483647) throw new Error('Informe preços válidos e positivos ou zero.'); return cents; }
export function MenuPanel() {
  const [catalog, setCatalog] = useState<Catalog>();
  const [kind, setKind] = useState<Kind>('products'), [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  useEffect(() => { let active = true; apiRequest<Catalog>('menu').then((data) => { if (active) { setCatalog(data); setError(''); } }).catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'Falha ao consultar cardápio.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [attempt]);
  function change<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((d) => d ? { ...d, [key]: value } : d); }
  const refresh = () => { setLoading(true); setAttempt((a) => a + 1); };
  const rows: Named[] = catalog?.[kind] ?? [];
  return <section className="menu-panel">
    <header className="menu-toolbar"><div><BookOpen size={18} /><p>Organize o que é vendido e as opções de cada produto.</p></div><Button variant="ghost" size="icon" aria-label="Atualizar cardápio" disabled={busy || loading} onClick={refresh}><RefreshCw className={loading ? 'animate-spin' : ''} /></Button></header>
    <nav className="menu-tabs" aria-label="Cadastros de cardápio">{(Object.keys(titles) as Kind[]).map((key) => <button type="button" key={key} aria-pressed={kind === key} disabled={busy} onClick={() => { setKind(key); setSearch(''); setDraft(undefined); setError(''); }}>{titles[key]}</button>)}</nav>
    {error && <p role="alert">{error}</p>}
    {!catalog ? <p role="status">{loading ? 'Carregando cardápio…' : 'Use atualizar para tentar novamente.'}</p> : draft ? <form className="menu-editor" onSubmit={async (event) => {
      event.preventDefault(); if (pending.current) return; setError('');
      try {
        const options = (values: Draft['options']) => values.map((o) => ({ id: o.id, name: o.name.trim(), priceDeltaInCents: amount(o.price) }));
        const payload = kind === 'products' ? { name: draft.name.trim(), description: draft.description, image: draft.image.trim(), categoryId: draft.categoryId, priceInCents: amount(draft.price), station: draft.station, active: draft.active, variants: options(draft.variants), containerIds: draft.containerIds, modifierGroupIds: draft.modifierGroupIds, ingredients: draft.ingredients.map((i) => ({ ingredientId: i.ingredientId, standard: i.standard, removable: i.removable, addonInCents: i.addon ? amount(i.price) : null })) } : kind === 'modifierGroups' ? { name: draft.name.trim(), minSelections: draft.minSelections, maxSelections: draft.maxSelections, options: options(draft.options) } : { name: draft.name.trim() };
        pending.current = true; setBusy(true);
        await apiRequest(`menu/${kind === 'modifierGroups' ? 'modifier-groups' : kind}/${encodeURIComponent(draft.id)}`, 'PUT', payload);
        setCatalog(await apiRequest<Catalog>('menu')); setDraft(undefined);
      } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
      finally { pending.current = false; setBusy(false); }
    }}>
      <header className="menu-editor-heading"><h3>{rows.some((r) => r.id === draft.id) ? 'Editar' : 'Cadastrar'} · {titles[kind]}</h3><Button type="button" variant="ghost" size="icon" aria-label="Voltar à lista" disabled={busy} onClick={() => setDraft(undefined)}><X /></Button></header>
      <fieldset disabled={busy} className="menu-fields"><label>Nome<Input value={draft.name} required maxLength={100} onChange={(e) => change('name', e.target.value)} /></label>
      {kind === 'products' && <>
        <label>Descrição<textarea value={draft.description} maxLength={2000} onChange={(e) => change('description', e.target.value)} /></label>
        <div className="menu-columns"><label>Categoria<select required value={draft.categoryId} onChange={(e) => change('categoryId', e.target.value)}><option value="">Selecione</option>{catalog.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Preço base (R$)<Input inputMode="decimal" value={draft.price} required onChange={(e) => change('price', e.target.value)} /></label><label>Preparo<select value={draft.station} onChange={(e) => change('station', e.target.value as Draft['station'])}><option value="KITCHEN">Cozinha</option><option value="BAR">Bar</option></select></label></div>
        {!catalog.categories.length && <p>Cadastre uma categoria antes de salvar o produto.</p>}
        <label>Imagem · URL ou caminho local<Input value={draft.image} maxLength={2000} placeholder="https://… ou /images/…" onChange={(e) => change('image', e.target.value)} /></label>
        <label className="menu-check"><input type="checkbox" checked={draft.active} onChange={(e) => change('active', e.target.checked)} />Disponível para venda</label>
        <fieldset><legend>Variações</legend><small>O acréscimo é somado ao preço base.</small><OptionRows rows={draft.variants} disabled={busy} onChange={(rows) => change('variants', rows)} /></fieldset>
        <fieldset><legend>Recipientes permitidos</legend><div className="menu-choices">{catalog.containers.map((c) => <label className="menu-check" key={c.id}><input type="checkbox" checked={draft.containerIds.includes(c.id)} onChange={(e) => change('containerIds', e.target.checked ? [...draft.containerIds, c.id] : draft.containerIds.filter((id) => id !== c.id))} />{c.name}</label>)}</div>{!catalog.containers.length && <small>Cadastre recipientes na aba correspondente, se o produto precisar.</small>}</fieldset>
        <fieldset><legend>Composição e adicionais</legend><p>O preço do adicional é por porção em cada unidade do produto.</p>{catalog.ingredients.map((i) => {
          const link = draft.ingredients.find((entry) => entry.ingredientId === i.id);
          const update = (patch: Partial<NonNullable<typeof link>>) => change('ingredients', draft.ingredients.map((v) => v.ingredientId === i.id ? { ...v, ...patch } : v));
          return <div className="menu-ingredient" key={i.id}><label className="menu-check"><input type="checkbox" checked={!!link} onChange={(e) => change('ingredients', e.target.checked ? [...draft.ingredients, { ingredientId: i.id, standard: true, removable: true, addon: false, price: '0,00' }] : draft.ingredients.filter((v) => v.ingredientId !== i.id))} />{i.name}{!i.active && <small> · inativo</small>}</label>{link && <div className="menu-ingredient-settings"><label className="menu-check"><input type="checkbox" checked={link.standard} onChange={(e) => update({ standard: e.target.checked, removable: e.target.checked && link.removable })} />Composição padrão</label><label className="menu-check"><input type="checkbox" checked={link.removable} disabled={!link.standard} onChange={(e) => update({ removable: e.target.checked })} />Removível</label><label className="menu-check"><input type="checkbox" checked={link.addon} onChange={(e) => update({ addon: e.target.checked })} />Permitir adicional</label>{link.addon && <label>Porção extra (R$)<Input inputMode="decimal" value={link.price} onChange={(e) => update({ price: e.target.value })} required /></label>}</div>}</div>;
        })}{!catalog.ingredients.length && <small>Cadastre ingredientes para definir a composição.</small>}</fieldset>
        <fieldset><legend>Grupos de modificadores</legend><div className="menu-choices">{catalog.modifierGroups.map((g) => <label className="menu-check" key={g.id}><input type="checkbox" checked={draft.modifierGroupIds.includes(g.id)} onChange={(e) => change('modifierGroupIds', e.target.checked ? [...draft.modifierGroupIds, g.id] : draft.modifierGroupIds.filter((id) => id !== g.id))} />{g.name} · {g.minSelections > 0 ? 'obrigatório' : 'opcional'}</label>)}</div></fieldset>
      </>}
      {kind === 'modifierGroups' && <><p>Grupos são compartilhados. Alterações valem para todos os produtos vinculados.</p><div className="menu-columns"><label>Mínimo de opções<Input type="number" min={0} max={50} required value={draft.minSelections} onChange={(e) => change('minSelections', Number(e.target.value))} /></label><label>Máximo de opções<Input type="number" min={1} max={50} required value={draft.maxSelections} onChange={(e) => change('maxSelections', Number(e.target.value))} /></label></div><OptionRows rows={draft.options} disabled={busy} onChange={(rows) => change('options', rows)} /></>}
      </fieldset><footer><Button type="button" variant="ghost" disabled={busy} onClick={() => setDraft(undefined)}>Cancelar</Button><Button type="submit" disabled={busy || !draft.name.trim() || (kind === 'products' && !draft.categoryId)}>{busy ? 'Salvando…' : 'Salvar'}</Button></footer>
    </form> : <><div className="menu-list-tools"><Input aria-label={`Buscar ${titles[kind].toLowerCase()}`} placeholder="Buscar pelo nome" value={search} onChange={(e) => setSearch(e.target.value)} /><Button variant="ghost" onClick={() => { setDraft(makeDraft(catalog)); setError(''); }}><Plus size={16} />Cadastrar</Button></div>
      {rows.filter((row) => row.name.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))).map((row) => { const product = kind === 'products' ? row as Product : null; return <div className="menu-list-row" key={row.id}><div><strong>{row.name}</strong>{product && <small>{catalog.categories.find((c) => c.id === product.categoryId)?.name} · {product.station === 'BAR' ? 'Bar' : 'Cozinha'} · {product.active ? 'Ativo' : 'Inativo'} · R$ {moneyInput(product.priceInCents)}</small>}</div><Button variant="ghost" size="icon" aria-label={`Editar ${row.name}`} onClick={() => { setDraft(makeDraft(catalog, row, kind)); setError(''); }}><Pencil size={16} strokeWidth={1.5} /></Button></div>; })}
      {!rows.length && <p>Nenhum cadastro. Use cadastrar para começar.</p>}
    </>}
  </section>;
}
function OptionRows({ rows, onChange, disabled }: { rows: Draft['options']; onChange: (rows: Draft['options']) => void; disabled: boolean }) {
  return <div className="menu-options">{rows.map((row, index) => <div className="menu-option-row" key={row.id}><label>Nome<Input required maxLength={100} value={row.name} onChange={(e) => onChange(rows.map((o, i) => i === index ? { ...o, name: e.target.value } : o))} /></label><label>Acréscimo (R$)<Input inputMode="decimal" required value={row.price} onChange={(e) => onChange(rows.map((o, i) => i === index ? { ...o, price: e.target.value } : o))} /></label><Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label={`Remover ${row.name || 'opção'}`} onClick={() => onChange(rows.filter((o) => o.id !== row.id))}><Trash2 size={15} /></Button></div>)}<Button type="button" variant="ghost" disabled={disabled} onClick={() => onChange([...rows, { id: crypto.randomUUID(), name: '', price: '0,00' }])}><Plus size={15} />Adicionar opção</Button></div>;
}
