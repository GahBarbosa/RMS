export const successDuration = 4500;
export const errorDuration = Infinity;

export function apiSuccessMessage(path: string, result: unknown): string {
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
  if (path === "identity/login") return "Acesso realizado.";
  if (path === "identity/logout") return "Sessão encerrada.";
  if (path === "identity/employees") return "Funcionário cadastrado.";
  if (path.startsWith("operations/stock")) return "Estoque atualizado.";
  if (path.startsWith("operations/")) return "Operação concluída.";
  return "Alteração salva.";
}
