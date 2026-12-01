"use client";
import { useRef, useState } from 'react';
import { RefreshCw, Plus, Minus, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { apiRequest } from '@/features/identity/identity-api';
import { useCashShift } from './CashShiftContext';
import { CashShiftGate, cashMoney } from './CashShiftGate';
import { centsFromInput } from './payment-input';
export function CashShiftPanel() { return <CashShiftGate compact><OpenShiftPanel /></CashShiftGate>; }
function OpenShiftPanel() {
  const { state, refresh, refreshAfterMutation, refreshing } = useCashShift();
  const shift = state?.shift;
  const [action, setAction] = useState<'SUPPLY' | 'WITHDRAWAL' | 'CLOSE' | null>(null);
  const [amount, setAmount] = useState(''), [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pending = useRef(false);
  const attempt = useRef<{ key: string; requestId: string } | null>(null);
  if (!shift) return null;
  const cents = centsFromInput(amount);
  const difference = cents === null ? null : cents - shift.expectedCashInCents;
  const valid = cents !== null && cents <= 2147483647 && (action === 'CLOSE' ? cents >= 0 && (difference === 0 || notes.trim().length >= 3) : cents > 0 && notes.trim().length >= 3);
  const open = (value: typeof action) => { setAction(value); setAmount(''); setNotes(''); setError(''); attempt.current = null; };
  return <section className="cash-shift-panel">
    <header><div><span className="cash-shift-eyebrow">Turno aberto</span><h2>{shift.drawerName}</h2><p>{shift.employeeName}</p><small>{new Date(shift.openedAt).toLocaleString('pt-BR')}</small></div><Button variant="ghost" size="icon" disabled={busy || refreshing} onClick={() => void refresh()} aria-label="Atualizar turno"><RefreshCw className={refreshing ? 'animate-spin' : ''} /></Button></header>
    <dl className="cash-shift-values"><div><dt>Saldo inicial</dt><dd>{cashMoney(shift.openingInCents)}</dd></div><div><dt>Recebimentos em dinheiro</dt><dd>{cashMoney(shift.received.CASH)}</dd></div><div><dt>Suprimentos</dt><dd>{cashMoney(shift.suppliesInCents)}</dd></div><div><dt>Sangrias</dt><dd>− {cashMoney(shift.withdrawalsInCents)}</dd></div>{shift.adjustmentsInCents !== 0 && <div><dt>Ajustes e conciliações</dt><dd>{cashMoney(shift.adjustmentsInCents)}</dd></div>}</dl>
    <div className="cash-shift-total"><span>Dinheiro esperado</span><strong>{cashMoney(shift.expectedCashInCents)}</strong></div>
    <dl className="cash-shift-values cash-shift-digital">{([['PIX', 'Pix'], ['DEBIT', 'Débito'], ['CREDIT', 'Crédito']] as const).map(([method, label]) => <div key={method}><dt>{label}</dt><dd>{cashMoney(shift.received[method])}</dd></div>)}</dl>
    <div className="cash-shift-actions"><Button variant="ghost" disabled={busy} onClick={() => open('SUPPLY')}><Plus size={16} />Suprimento</Button><Button variant="ghost" disabled={busy} onClick={() => open('WITHDRAWAL')}><Minus size={16} />Sangria</Button><Button variant="ghost" disabled={busy} onClick={() => open('CLOSE')}><LockKeyhole size={16} />Fechar turno</Button></div>
    <h3>Últimas movimentações</h3>{!shift.movements.length && <p>Nenhuma movimentação manual neste turno.</p>}<ul className="cash-shift-history">{shift.movements.map((entry) => <li key={entry.id}><div><strong>{entry.kind === 'SUPPLY' ? 'Suprimento' : 'Sangria'} · {cashMoney(entry.corrections?.[0]?.correctedAmountInCents ?? entry.amountInCents)}</strong><small>{entry.corrections?.[0] ? `Valor original ${cashMoney(entry.amountInCents)} · corrigido por ${entry.corrections[0].employeeName} · ` : ""}{entry.reason} · {new Date(entry.createdAt).toLocaleTimeString('pt-BR')}</small></div></li>)}</ul>
    {!!shift.adjustments?.length && <><h3>Histórico de ajustes</h3><ul className="cash-shift-history">{shift.adjustments.map((entry) => <li key={entry.id}><div><strong>{entry.kind === 'WITHDRAWAL' ? 'Sangria gerencial' : entry.kind === 'WITHDRAWAL_CORRECTION' ? 'Correção de sangria' : 'Ajuste de saldo'} · {cashMoney(entry.previousBalanceInCents)} → {cashMoney(entry.newBalanceInCents)}</strong><small>{entry.employeeName} · {entry.reason} · {new Date(entry.createdAt).toLocaleString('pt-BR')}</small></div></li>)}</ul></>}
    {!!state.recentClosed.length && <><h3>Últimos fechamentos</h3><ul className="cash-shift-history">{state.recentClosed.map((entry) => <li key={entry.id}><div><strong>{cashMoney(entry.countedClosingInCents ?? 0)}</strong><small>{new Date(entry.closedAt!).toLocaleString('pt-BR')} · Diferença: {cashMoney(entry.differenceInCents ?? 0)}</small>{entry.closingNotes && <small>{entry.closingNotes}</small>}</div></li>)}</ul></>}
    <AlertDialog open={action !== null} onOpenChange={(value) => { if (!value && !busy) setAction(null); }}><AlertDialogContent className="cash-shift-dialog"><AlertDialogHeader><AlertDialogTitle>{action === 'CLOSE' ? 'Fechamento do turno' : action === 'SUPPLY' ? 'Suprimento de dinheiro' : 'Sangria de dinheiro'}</AlertDialogTitle><AlertDialogDescription>{action === 'CLOSE' ? 'Conte o dinheiro físico antes de confirmar. Uma diferença precisa ser justificada.' : 'Registre o valor movimentado e o motivo. O saldo será atualizado após a confirmação.'}</AlertDialogDescription></AlertDialogHeader>
      <form onSubmit={async (event) => {
        event.preventDefault(); if (!valid || pending.current || !action) return; pending.current = true; setBusy(true); setError('');
        const payload = action === 'CLOSE' ? { countedInCents: cents, expectedCashInCents: shift.expectedCashInCents, notes: notes.trim() } : { kind: action, amountInCents: cents, expectedCashInCents: shift.expectedCashInCents, reason: notes.trim() };
        const key = JSON.stringify([shift.id, action, payload]); if (attempt.current?.key !== key) attempt.current = { key, requestId: crypto.randomUUID() };
        try { await apiRequest(`cash-shifts/${shift.id}/${action === 'CLOSE' ? 'close' : 'movements'}`, 'POST', { ...payload, requestId: attempt.current.requestId }); setAction(null); await refreshAfterMutation(); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha ao registrar.'); }
        finally { pending.current = false; setBusy(false); }
      }}>
        <p>Dinheiro esperado: <strong>{cashMoney(shift.expectedCashInCents)}</strong></p>
        <label>{action === 'CLOSE' ? 'Dinheiro contado (R$)' : 'Valor (R$)'}<Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="0,00" required disabled={busy} /></label>
        {action === 'CLOSE' && difference !== null && <p>Diferença: <strong>{cashMoney(difference)}</strong></p>}
        <label>{action === 'CLOSE' ? 'Justificativa da diferença / observação' : 'Motivo'}<Input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={300} required={action !== 'CLOSE' || difference !== 0} disabled={busy} /></label>
        {error && <p role="alert">{error}</p>}
        <AlertDialogFooter><AlertDialogCancel type="button" disabled={busy}>Voltar</AlertDialogCancel><Button type="submit" disabled={busy || !valid}>{busy ? 'Registrando…' : action === 'CLOSE' ? 'Confirmar fechamento' : 'Confirmar movimentação'}</Button></AlertDialogFooter>
      </form>
    </AlertDialogContent></AlertDialog>
  </section>;
}
