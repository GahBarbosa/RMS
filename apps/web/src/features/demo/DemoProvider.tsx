"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  identityRequest,
  type Employee,
} from "@/features/identity/identity-api";
import { isBrowserDemo } from "./demo-mode";
import { notifyApiError } from "@/features/feedback/api-feedback";
import { resetLocalDemo, demoStorageKey } from "./local-storage";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import "./demo.css";
type State = {
  mode: "loading" | "normal" | "demo" | "error";
  employees: Employee[];
  error?: string;
};
const DemoContext = createContext<State>({ mode: "loading", employees: [] });
export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ mode: "loading", employees: [] });
  useEffect(() => {
    let active = true;
    const load = () =>
      (isBrowserDemo()
        ? identityRequest<{ enabled: boolean; employees?: Employee[] }>("demo")
        : Promise.resolve({ enabled: false, employees: [] })
      )
        .then((result) => {
          if (active)
            setState({
              mode: result.enabled ? "demo" : "normal",
              employees: result.employees ?? [],
            });
        })
        .catch((cause: unknown) => {
          if (active)
            setState({
              mode: isBrowserDemo() ? "demo" : "error",
              employees: [],
              error:
                cause instanceof Error
                  ? cause.message
                  : "Não foi possível ler os dados locais.",
            });
        });
    const changed = () => {
      void load();
    };
    const stored = (event: StorageEvent) => {
      if (event.key === demoStorageKey || event.key === null) changed();
    };
    void load();
    window.addEventListener("rms-demo-changed", changed);
    window.addEventListener("storage", stored);
    return () => {
      active = false;
      window.removeEventListener("rms-demo-changed", changed);
      window.removeEventListener("storage", stored);
    };
  }, []);
  return <DemoContext.Provider value={state}>{children}</DemoContext.Provider>;
}
export const useDemo = () => useContext(DemoContext);
export function DemoNotice() {
  const { mode } = useDemo();
  return mode === "demo" ? (
    <aside
      className="demo-ribbon"
      role="status"
      title="Demonstração com dados fictícios salvos apenas neste navegador. Não informe dados reais."
    >
      <strong>Demonstração</strong>
      <span>
        Dados fictícios · salvos neste navegador · não compartilhados entre
        dispositivos.
      </span>
      <AlertDialog>
        <AlertDialogTrigger className="demo-reset">
          Restaurar demonstração
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar os dados fictícios?</AlertDialogTitle>
            <AlertDialogDescription>
              As alterações da demonstração neste navegador serão apagadas.
              Preferências visuais e dados da API local serão preservados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                try {
                  resetLocalDemo();
                  window.location.assign(
                    new URL("/login", window.location.origin).href,
                  );
                } catch (cause) {
                  notifyApiError("demo/reset", cause);
                }
              }}
            >
              Restaurar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  ) : null;
}
