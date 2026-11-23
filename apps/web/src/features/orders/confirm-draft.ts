import { toCreateServiceSessionDto } from "./create-service-session.mapper.ts";
import { createServiceSession } from "./service-sessions.api.ts";
import type { OrderDraft } from "./types.ts";

export async function confirmDraft(
  draft: OrderDraft,
  tableId: string,
  save: (draft: OrderDraft) => void,
  submit = createServiceSession,
) {
  const pending: OrderDraft = { ...draft, selectedTableId: tableId };
  save(pending);
  const session = await submit(toCreateServiceSessionDto(pending));
  save({
    ...pending,
    status: "CONFIRMED",
    serverId: session.id,
    tabs: pending.tabs.map((tab) => ({
      ...tab,
      items: tab.items.map((item) => ({
        ...item,
        status: item.status === "DRAFT" ? "CONFIRMED" : item.status,
      })),
    })),
  });
}
