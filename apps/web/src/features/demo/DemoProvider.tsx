"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { identityRequest, type Employee } from '@/features/identity/identity-api';
import './demo.css';
type State = { mode: 'loading' | 'normal' | 'demo' | 'error'; employees: Employee[] };
const DemoContext = createContext<State>({ mode: 'loading', employees: [] });
export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ mode: 'loading', employees: [] });
  useEffect(() => {
    let active = true;
    identityRequest<{ enabled: boolean; employees?: Employee[] }>('demo').then((result) => { if (active) setState({ mode: result.enabled ? 'demo' : 'normal', employees: result.employees ?? [] }); }).catch(() => { if (active) setState({ mode: 'error', employees: [] }); });
    return () => { active = false; };
  }, []);
  return <DemoContext.Provider value={state}>{children}</DemoContext.Provider>;
}
export const useDemo = () => useContext(DemoContext);
export function DemoNotice() {
  const { mode } = useDemo();
  return mode === 'demo' ? <aside className="demo-ribbon" role="status" title="Ambiente público de demonstração. Dados fictícios em SQLite temporário. Alterações podem reiniciar ou divergir entre instâncias. Não informe dados reais."><strong>Demonstração</strong><span>Dados fictícios · SQLite temporário · alterações podem ser reiniciadas. Não informe dados reais.</span></aside> : null;
}
