import type { OrderDraft } from "./types";
import type {
  CreateOrderItemDto,
  CreateServiceSessionDto,
} from "./create-service-session.dto";

export function toCreateServiceSessionDto(
  draft: OrderDraft,
): CreateServiceSessionDto {
  if (!draft.selectedTableId) {
    throw new Error("A mesa do atendimento não foi selecionada.");
  }

  return {
    tableId: draft.selectedTableId,

    tabs: draft.tabs.map((tab) => ({
      number: tab.number,

      items: tab.items
        .filter((item) => item.status !== "CANCELLED")
        .map(
          (item): CreateOrderItemDto => ({
            productId: item.productId,
            quantity: item.quantity,

            requestedBy: item.requestedBy,

            participants: item.participants.map((participant) => ({
              tabNumber: participant.tabNumber,
              amountInCents: participant.amountInCents,
            })),

            modifiers: item.modifiers.map((modifier) => ({
              groupId: modifier.groupId,
              optionId: modifier.optionId,
            })),

            removedIngredients: item.removedIngredients,

            ...(item.notes.trim()
              ? { notes: item.notes.trim() }
              : {}),
          }),
        ),
    })),
  };
}