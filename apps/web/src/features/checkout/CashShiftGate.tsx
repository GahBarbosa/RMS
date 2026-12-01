"use client";
import { useRef, useState, type ReactNode } from "react";
import { Wallet, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AccessScreen } from "@/features/identity/AccessScreen";
import { landingPath } from "@/features/identity/operation-areas";
import { apiRequest } from "@/features/identity/identity-api";
import { centsFromInput } from "./payment-input";
import { useCashShift } from "./CashShiftContext";
import './cash-shift.css';
export const cashMoney = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value / 100);
export function CashShiftGate({ children, compact = false, keepMounted = false }: { children: ReactNode; compact?: boolean; keepMounted?: boolean }) {
  const { employee, state, error, refresh, refreshing } = useCashShift();
  let blocked: ReactNode = null;
  if (!employee) blocked = <AccessScreen message={error || 'Verificando operador…'} href={error ? '/login' : undefined} action="Entrar" />;
  else if (!employee.roles.includes('CASHIER') && !employee.roles.includes('MANAGER')) blocked = <AccessScreen message="Seu perfil não tem acesso ao caixa." href={landingPath(employee.roles)} action="Minha área" />;
  else if (!state || error) blocked = <section className="cash-opening-page" data-compact={compact}><div className="cash-opening"><Wallet size={24} /><h1>Conferindo seu turno</h1><p role={error ? 'alert' : 'status'}>{error || 'Consultando abertura do caixa…'}</p>{error && <Button disabled={refreshing} onClick={() => void refresh()}>Tentar novamente</Button>}</div></section>;
  else if (!state.shift || !state.shift.drawerId) blocked = <CashShiftOpening compact={compact} />;
  // Keep the route segment in the tree so Next can validate navigation, while the gate hides its tools.
  if (keepMounted) return <><div hidden={blocked !== null} style={{ display: blocked === null ? 'contents' : 'none' }}>{children}</div>{blocked}</>;
  return blocked ?? children;
}
export function CashShiftOpening({ compact = false }: { compact?: boolean }) {
  const { employee, state, refreshAfterMutation } = useCashShift();
  const [drawerId, setDrawerId] = useState('');
  const [amount, setAmount] = useState(''), [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pending = useRef(false);
  const attempt = useRef<{ key: string; requestId: string } | null>(null);
  const cents = centsFromInput(amount), verified = centsFromInput(confirmation);
  const drawer = state?.drawers.find((entry) => entry.id === drawerId);
  const pendingShiftId = state?.pendingShiftId;
  const valid = !!drawer && !drawer.occupiedBy && cents !== null && cents >= 0 && cents <= 2147483647 && verified === cents;
  return <section className="cash-opening-page" data-compact={compact}><form className="cash-opening" onSubmit={async (event) => {
    event.preventDefault(); if (!valid || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    const key = JSON.stringify([pendingShiftId, drawerId, cents]);
    if (attempt.current?.key !== key) attempt.current = { key, requestId: crypto.randomUUID() };
    const path = pendingShiftId ? `cash-shifts/${pendingShiftId}/drawer` : 'cash-shifts';
    const payload = { requestId: attempt.current.requestId, drawerId, openingInCents: cents, confirmationInCents: verified };
    try { await apiRequest(path, 'POST', payload); await refreshAfterMutation(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha ao abrir o turno.'); }
    finally { pending.current = false; setBusy(false); }
  }}>
    <Wallet size={28} strokeWidth={1.3} /><span className="cash-shift-eyebrow">Abertura do caixa · {employee?.name}</span><h1>{pendingShiftId ? "Vincule seu turno a uma gaveta." : "Confira o saldo inicial."}</h1>
    <p>Conte o dinheiro disponível na gaveta e confirme o valor para iniciar seu turno. Pix e cartões não entram nesta contagem.</p>
    {pendingShiftId && <p>Seu turno anterior foi preservado. Escolha a gaveta e conte o dinheiro para vinculá-la antes de continuar recebendo.</p>}
    <fieldset className="cash-drawer-choices" disabled={busy}><legend>Gaveta física</legend>{state?.drawers.map((entry) => <label key={entry.id} data-selected={drawerId === entry.id}><input type="radio" name="drawer" value={entry.id} checked={drawerId === entry.id} disabled={!!entry.occupiedBy} onChange={() => setDrawerId(entry.id)} /><span><strong>{entry.name}</strong><small>{entry.occupiedBy ? `Ocupada · ${entry.occupiedBy}` : 'Livre'}</small></span></label>)}</fieldset>
    {!state?.drawers.length && <p role="status">Nenhuma gaveta cadastrada. Solicite ao gerente o cadastro em Gavetas de caixa.</p>}
    <label>Saldo inicial contado (R$)<Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="0,00" autoComplete="off" disabled={busy} required /></label>
    <label>Repita o valor para conferir (R$)<Input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} inputMode="decimal" placeholder="0,00" autoComplete="off" disabled={busy} required /></label>
    {confirmation && cents !== verified && <p className="cash-shift-hint">Informe valores válidos e iguais nos dois campos.</p>}
    <div className="cash-shift-total"><span>Saldo de abertura</span><strong>{cents !== null && cents <= 2147483647 ? cashMoney(cents) : '—'}</strong></div>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" disabled={busy || !valid}>{busy ? 'Confirmando…' : pendingShiftId ? 'Conferir e vincular gaveta' : 'Conferir e abrir caixa'}<ArrowRight size={16} /></Button>
    <small>Sair da conta não encerra o turno. Use o fechamento do caixa ao concluir seu trabalho.</small>
  </form></section>;
}
