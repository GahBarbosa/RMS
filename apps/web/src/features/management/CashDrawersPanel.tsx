"use client";
import { useEffect, useRef, useState } from 'react';
import { Plus, Pencil, RefreshCw, BanknoteArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { apiRequest } from '@/features/identity/identity-api';
import { cashMoney } from '@/features/checkout/CashShiftGate';
import { useCashShift, type CashShiftSummary, type DrawerAdjustment } from '@/features/checkout/CashShiftContext';
import { centsFromInput } from '@/features/checkout/payment-input';
import '@/features/checkout/cash-shift.css';
type Drawer = { id: string; name: string; balanceInCents: number; active: boolean; shift: CashShiftSummary | null; adjustments: DrawerAdjustment[] };
type Movement = CashShiftSummary['movements'][number];
type Action = { kind: 'CREATE' } | { kind: 'BALANCE'; drawer: Drawer } | { kind: 'TAKE'; drawer: Drawer } | { kind: 'WITHDRAWAL'; drawer: Drawer; movement: Movement };
export function CashDrawersPanel() {
  const { refreshAfterMutation } = useCashShift();
  const [drawers, setDrawers] = useState<Drawer[]>();
  const [attempt, setAttempt] = useState(0), [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState(''), [saving, setSaving] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState(''), [amount, setAmount] = useState(''), [reason, setReason] = useState('');
  const pending = useRef(false), mutation = useRef<{ key: string; requestId: string } | null>(null);
  useEffect(() => {
    let active = true;
    apiRequest<Drawer[]>('cash-drawers').then((value) => { if (active) { setDrawers(value); setError(''); } }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Falha ao carregar gavetas.'); }).finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [attempt]);
  useEffect(() => { const timer = setInterval(() => setAttempt((value) => value + 1), 15000); return () => clearInterval(timer); }, []);
  const refresh = () => { setRefreshing(true); setAttempt((value) => value + 1); };
  function open(value: Action) { setAction(value); setName(''); setAmount(''); setReason(''); setError(''); mutation.current = null; }
  const cents = centsFromInput(amount);
  const valid = cents !== null && cents <= 2147483647 && (action?.kind !== 'TAKE' || (cents > 0 && cents <= action.drawer.balanceInCents)) && (action?.kind === 'CREATE' ? name.trim().length >= 2 : reason.trim().length >= 3);
  return <section className="cash-drawers-panel">
    <header className="cash-drawers-heading"><p>Uma gaveta física por operador. Ajustes exigem motivo e ficam no histórico.</p><Button variant="ghost" size="icon" aria-label="Atualizar gavetas" disabled={saving || refreshing} onClick={refresh}><RefreshCw className={refreshing ? 'animate-spin' : ''} /></Button></header>
    <Button variant="ghost" disabled={saving} onClick={() => open({ kind: 'CREATE' })}><Plus size={16} />Cadastrar gaveta</Button>
    {error && !action && <p role="alert">{error}</p>}
    {!drawers && <p role="status">Carregando gavetas…</p>}
    {drawers?.length === 0 && <p>Nenhuma gaveta cadastrada. Cadastre o nome físico e o saldo de dinheiro conferido.</p>}
    {drawers?.map((drawer) => <section className="cash-drawer-card" key={drawer.id}>
      <header><div><h3>{drawer.name}</h3><small>{drawer.shift ? `Ocupada · ${drawer.shift.employeeName}` : 'Livre'}</small></div><div><strong>{cashMoney(drawer.balanceInCents)}</strong><Button variant="ghost" size="icon" disabled={saving || drawer.balanceInCents === 0} title="Registrar sangria" aria-label={`Registrar sangria de ${drawer.name}`} onClick={() => open({ kind: 'TAKE', drawer })}><BanknoteArrowDown size={16} strokeWidth={1.5} /></Button><Button variant="ghost" size="icon" disabled={saving} title="Ajustar saldo" aria-label={`Ajustar saldo de ${drawer.name}`} onClick={() => open({ kind: 'BALANCE', drawer })}><Pencil size={15} strokeWidth={1.5} /></Button></div></header>
      {drawer.shift && <details><summary>Sangrias recentes do turno</summary><ul className="cash-shift-history">{drawer.shift.movements.filter((entry) => entry.kind === 'WITHDRAWAL').map((entry) => <li key={entry.id} className="cash-drawer-withdrawal"><div><strong>{cashMoney(entry.corrections[0]?.correctedAmountInCents ?? entry.amountInCents)}</strong><small>{entry.reason} · {new Date(entry.createdAt).toLocaleString('pt-BR')}</small>{entry.corrections[0] && <small>Original: {cashMoney(entry.amountInCents)} · correção por {entry.corrections[0].employeeName}</small>}</div><Button variant="ghost" size="icon" disabled={saving} title="Corrigir sangria" aria-label={`Corrigir sangria de ${drawer.name} de ${cashMoney(entry.corrections[0]?.correctedAmountInCents ?? entry.amountInCents)}`} onClick={() => open({ kind: 'WITHDRAWAL', drawer, movement: entry })}><Pencil size={15} strokeWidth={1.5} /></Button></li>)}</ul>{!drawer.shift.movements.some((entry) => entry.kind === 'WITHDRAWAL') && <p>Sem sangrias recentes.</p>}</details>}
      <details><summary>Histórico de ajustes · {drawer.adjustments.length}</summary><ul className="cash-shift-history">{drawer.adjustments.map((entry) => <li key={entry.id}><div><strong>{entry.kind === 'WITHDRAWAL' ? 'Sangria gerencial' : entry.kind === 'INITIAL' ? 'Cadastro' : entry.kind === 'WITHDRAWAL_CORRECTION' ? 'Correção de sangria' : 'Ajuste de saldo'} · {cashMoney(entry.previousBalanceInCents)} → {cashMoney(entry.newBalanceInCents)}</strong><small>{entry.employeeName} · {entry.reason}</small><small>{new Date(entry.createdAt).toLocaleString('pt-BR')}</small></div></li>)}</ul></details>
    </section>)}
    <AlertDialog open={action !== null} onOpenChange={(value) => { if (!value && !saving) setAction(null); }}><AlertDialogContent className="cash-shift-dialog"><AlertDialogHeader><AlertDialogTitle>{action?.kind === 'TAKE' ? 'Registrar sangria' : action?.kind === 'CREATE' ? 'Cadastrar gaveta física' : action?.kind === 'WITHDRAWAL' ? 'Corrigir sangria' : 'Ajustar saldo da gaveta'}</AlertDialogTitle><AlertDialogDescription>{action?.kind === 'TAKE' ? 'Informe o valor retirado e o motivo. Não é necessário abrir turno nem contar o saldo da gaveta.' : action?.kind === 'CREATE' ? 'Identifique a gaveta e informe o dinheiro disponível, já conferido.' : 'O registro original será preservado. Informe o novo valor e justifique a alteração.'}</AlertDialogDescription></AlertDialogHeader>
      <form onSubmit={async (event) => {
        event.preventDefault(); if (!valid || !action || pending.current) return; pending.current = true; setSaving(true); setError('');
        const path = action.kind === 'TAKE' ? `cash-drawers/${action.drawer.id}/withdrawals` : action.kind === 'CREATE' ? 'cash-drawers' : action.kind === 'BALANCE' ? `cash-drawers/${action.drawer.id}/balance` : `cash-drawers/${action.drawer.id}/withdrawals/${action.movement.id}/correct`;
        const payload = action.kind === 'TAKE' ? { amountInCents: cents, expectedBalanceInCents: action.drawer.balanceInCents, ...(action.drawer.shift ? { expectedShiftId: action.drawer.shift.id } : {}), reason: reason.trim() } : action.kind === 'CREATE' ? { name: name.trim(), balanceInCents: cents } : action.kind === 'BALANCE' ? { balanceInCents: cents, expectedBalanceInCents: action.drawer.balanceInCents, ...(action.drawer.shift ? { expectedShiftId: action.drawer.shift.id } : {}), reason: reason.trim() } : { amountInCents: cents, expectedAmountInCents: action.movement.corrections[0]?.correctedAmountInCents ?? action.movement.amountInCents, expectedBalanceInCents: action.drawer.balanceInCents, reason: reason.trim() };
        const key = JSON.stringify([path, payload]); if (mutation.current?.key !== key) mutation.current = { key, requestId: crypto.randomUUID() };
        try { await apiRequest(path, 'POST', { ...payload, requestId: mutation.current.requestId }); setAction(null); refresh(); await refreshAfterMutation(); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível registrar o ajuste.'); }
        finally { pending.current = false; setSaving(false); }
      }}>
        {action?.kind === 'CREATE' ? <label>Nome da gaveta<Input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required disabled={saving} placeholder="Ex.: Caixa salão · gaveta 1" /></label> : <p>{action?.drawer.name} · Saldo atual: <strong>{cashMoney(action?.drawer.balanceInCents ?? 0)}</strong>{action?.kind === 'WITHDRAWAL' && <> · Sangria atual: {cashMoney(action.movement.corrections[0]?.correctedAmountInCents ?? action.movement.amountInCents)}</>}</p>}
        <label>{action?.kind === 'TAKE' ? 'Valor retirado (R$)' : action?.kind === 'WITHDRAWAL' ? 'Novo valor da sangria (R$)' : action?.kind === 'CREATE' ? 'Saldo inicial da gaveta (R$)' : 'Novo saldo de dinheiro (R$)'}<Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" required disabled={saving} placeholder="0,00" /></label>
        {action?.kind !== 'CREATE' && <label>Motivo do ajuste<Input value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={300} required disabled={saving} /></label>}
        {error && <p role="alert">{error} Feche esta janela e atualize as gavetas se os valores tiverem mudado.</p>}
        <AlertDialogFooter><AlertDialogCancel type="button" disabled={saving}>Voltar</AlertDialogCancel><Button type="submit" disabled={saving || !valid}>{saving ? 'Registrando…' : 'Confirmar'}</Button></AlertDialogFooter>
      </form>
    </AlertDialogContent></AlertDialog>
  </section>;
}
