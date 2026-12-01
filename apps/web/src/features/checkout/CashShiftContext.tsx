"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apiRequest, identityRequest, type Employee } from "@/features/identity/identity-api";
export type CashShift = { drawerId: string | null; drawerName: string | null; id: string; employeeName: string; openingInCents: number; openedAt: string; closedAt: string | null; expectedClosingInCents: number | null; countedClosingInCents: number | null; differenceInCents: number | null; closingNotes: string | null };
export type CashShiftSummary = CashShift & { received: Record<'CASH' | 'PIX' | 'DEBIT' | 'CREDIT', number>; suppliesInCents: number; withdrawalsInCents: number; adjustmentsInCents: number; adjustments: DrawerAdjustment[]; expectedCashInCents: number; movements: { id: string; kind: 'SUPPLY' | 'WITHDRAWAL'; amountInCents: number; reason: string; createdAt: string; corrections: { correctedAmountInCents: number; employeeName: string; reason: string }[] }[] };
export type DrawerAdjustment = { id: string; kind: 'WITHDRAWAL' | 'INITIAL' | 'BALANCE' | 'WITHDRAWAL_CORRECTION'; previousBalanceInCents: number; newBalanceInCents: number; deltaInCents: number; employeeName: string; reason: string; createdAt: string; correctedAmountInCents: number | null };
export type DrawerChoice = { id: string; name: string; occupiedBy: string | null };
type State = { pendingShiftId: string | null; drawers: DrawerChoice[]; shift: CashShiftSummary | null; recentClosed: CashShift[] };
type Context = { employee?: Employee; state?: State; error: string; refreshing: boolean; refresh: () => Promise<void>; refreshAfterMutation: () => Promise<void> };
const CashShiftContext = createContext<Context | null>(null);
export function CashShiftProvider({ children }: { children: ReactNode }) {
  const [employee, setEmployee] = useState<Employee>();
  const [state, setState] = useState<State>();
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);
  const refresh = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    setRefreshing(true);
    inFlight.current = apiRequest<State>('cash-shifts/current').then((value) => { if (mounted.current) { setState(value); setError(""); } }).catch((cause: unknown) => { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Não foi possível conferir o turno.'); }).finally(() => { inFlight.current = null; if (mounted.current) setRefreshing(false); });
    return inFlight.current;
  }, []);
  const refreshAfterMutation = useCallback(async () => { if (inFlight.current) await inFlight.current; await refresh(); }, [refresh]);
  useEffect(() => {
    mounted.current = true;
    identityRequest<Employee>('me').then((value) => {
      if (!mounted.current) return;
      setEmployee(value);
      if (value.roles.includes('CASHIER') || value.roles.includes('MANAGER')) void refresh();
    }).catch((cause: unknown) => { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Entre para acessar o caixa.'); });
    return () => { mounted.current = false; };
  }, [refresh]);
  useEffect(() => {
    if (!employee || !(employee.roles.includes('CASHIER') || employee.roles.includes('MANAGER'))) return;
    const update = () => { void refreshAfterMutation(); };
    window.addEventListener('rms-cash-shift-changed', update);
    const timer = setInterval(update, 30000);
    return () => { window.removeEventListener('rms-cash-shift-changed', update); clearInterval(timer); };
  }, [employee, refreshAfterMutation]);
  return <CashShiftContext.Provider value={{ employee, state, error, refreshing, refresh, refreshAfterMutation }}>{children}</CashShiftContext.Provider>;
}
export function useCashShift() {
  const value = useContext(CashShiftContext);
  if (!value) throw new Error('O caixa precisa de CashShiftProvider.');
  return value;
}
