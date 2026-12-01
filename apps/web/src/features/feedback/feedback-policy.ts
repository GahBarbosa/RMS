export const successDuration = 4500;
export const importantErrorDuration = Infinity;
export const normalErrorDuration = 3000;
export type FailureContext = { method?: string; status?: number; importance?: "important" | "normal" };
export function apiErrorImportance(path: string, context: FailureContext = {}): "important" | "normal" {
  if (context.importance) return context.importance;
  if (context.status !== undefined && context.status >= 500) return "important";
  if (path === "identity/login" && context.status !== undefined && context.status < 500) return "normal";
  if (context.status === 401) return "important";
  if (path === "draft") return "important";
  const method = context.method?.toUpperCase();
  if (method) return ["GET", "HEAD"].includes(method) ? "normal" : "important";
  // Legacy callers without an HTTP method still protect payment/order failures.
  return path === "service-sessions" || path.startsWith("checkout/") && !path.startsWith("checkout/availability") ? "important" : "normal";
}
export function apiErrorDuration(path: string, context: FailureContext = {}) {
  return apiErrorImportance(path, context) === "important" ? importantErrorDuration : normalErrorDuration;
}

export function apiSuccessMessage(path: string, result: unknown): string {
  if (path.startsWith("menu/")) return "Cardápio salvo.";
  if (path === "cash-drawers") return "Gaveta cadastrada.";
  if (path.startsWith("cash-drawers/") && path.endsWith("/withdrawals")) return "Sangria registrada.";
  if (path.startsWith("cash-drawers/")) return "Ajuste da gaveta registrado com histórico.";
  if (path.startsWith("cash-shifts/") && path.endsWith("/drawer")) return "Turno vinculado à gaveta.";
  if (path === "cash-shifts") return "Caixa aberto. Saldo inicial registrado.";
  if (path.startsWith("cash-shifts/") && path.endsWith("/close")) return "Turno do caixa fechado. Conferência registrada.";
  if (path.startsWith("cash-shifts/") && path.endsWith("/movements")) return "Movimentação de dinheiro registrada.";
  if (path.endsWith("/reactivate")) return "Comanda reativada.";
  if (path.endsWith("/cancel")) return "Produto cancelado.";
  if (path.endsWith("/close-no-debt")) return "Comanda fechada sem débito.";
  if (/^checkout\/[^/]+$/.test(path)) {
    return result && typeof result === "object" && "closed" in result && result.closed === false
      ? "Pagamento parcial registrado. A comanda continua aberta."
      : "Pagamento registrado. Comanda fechada.";
  }
  if (path.startsWith("checkout/availability")) return "Disponibilidade atualizada.";
  if (path.startsWith("reception/schedule")) return "Calendário atualizado.";
  if (path === "operations/tabs") return "Comanda aberta.";
  if (path === "service-sessions") return "Pedido enviado.";
  if (path.startsWith("tables/")) return "Mesa atualizada.";
  if (path === "identity/demo-login") return "Perfil de demonstração selecionado.";
  if (path === "identity/login") return "Acesso realizado.";
  if (path === "identity/logout") return "Sessão encerrada.";
  if (path === "identity/employees") return "Funcionário cadastrado.";
  if (path.startsWith("operations/stock")) return "Estoque atualizado.";
  if (path.startsWith("operations/")) return "Operação concluída.";
  return "Alteração salva.";
}
