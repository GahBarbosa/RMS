import type { OrderDraft } from "./types";
import type { CreateOrderItemDto, CreateServiceSessionDto } from "./create-service-session.dto";
import { ingredientId } from "./order-rules.ts";

export function toCreateServiceSessionDto(draft: OrderDraft): CreateServiceSessionDto {
  if (!draft.selectedTableId) {
    throw new Error("A mesa do atendimento não foi selecionada.");
  }

  return {
    requestId: draft.id,
    tableId: draft.selectedTableId,
    tabs: draft.tabs.map((tab) => ({
      number: tab.number,
      items: tab.items.filter((item) => item.status !== "CANCELLED").map((item): CreateOrderItemDto => ({
        productId: item.productId,
        quantity: item.quantity,
        allocations: item.allocations,
        variantId: item.variantId,
        containerId: item.containerId ?? item.modifiers.find(({ groupId }) => groupId === "glass")?.optionId,
        requestedBy: item.requestedBy,
        participants: item.participants.map(({ tabNumber }) => tabNumber),
        modifiers: item.modifiers
          .filter(({ groupId }) => groupId !== "extras" && groupId !== "glass")
          .map(({ groupId, optionId }) => ({ groupId, optionId })),
        ingredients: item.ingredients?.map(({ ingredientId, action, quantity }) => ({
          ingredientId, action, quantity,
        })) ?? [
          ...item.removedIngredients.map((name) => ({ ingredientId: ingredientId(name), action: "REMOVE" as const })),
          ...item.modifiers.filter(({ groupId }) => groupId === "extras")
            .map(({ optionId }) => ({ ingredientId: optionId, action: "ADD" as const, quantity: 1 })),
        ],
        notes: item.notes.trim() || undefined,
      })),
    })),
  };
}
