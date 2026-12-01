import { toast } from "sonner";
import { apiSuccessMessage, apiErrorDuration, successDuration, type FailureContext } from "./feedback-policy.ts";

export function notifyApiSuccess(path: string, result: unknown) {
  if (typeof window !== "undefined") toast.success(apiSuccessMessage(path, result), { duration: successDuration, closeButton: true });
}
export function notifyApiError(path: string, cause: unknown, context: FailureContext = {}) {
  if (typeof window === "undefined") return;
  const message = cause instanceof Error ? cause.message : "Não foi possível concluir a operação.";
  toast.error(message, { id: "api-error:" + path + ":" + message, duration: apiErrorDuration(path, context), closeButton: true });
}
