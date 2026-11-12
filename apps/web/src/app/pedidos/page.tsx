
"use client";

import { useRouter } from "next/navigation";
import { createDraft, saveDraft } from "@/features/orders/draft-storage";

export default function OrdersPage() {
  const router = useRouter();

  function startOrder() {
    const draft = createDraft();

    saveDraft(draft);

    router.push(`/pedidos/novo?draftId=${draft.id}`);
  }

  return (
    <main className="order-start">
      <div className="order-start__content">
        <span className="order-eyebrow">OPERAÇÃO</span>

        <h1>Novo atendimento</h1>

        <p>
          Inicie um lançamento para uma mesa. Você poderá adicionar
          várias comandas antes de confirmar o atendimento.
        </p>

        <button onClick={startOrder}>
          Iniciar atendimento
        </button>
      </div>
    </main>
  );
}
