
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import OrdersFlow from "@/features/orders/OrdersFlow";

function NewOrderContent() {
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draftId");

  if (!draftId) {
    return <p>Identificador do atendimento não informado.</p>;
  }

  return <OrdersFlow key={draftId} draftId={draftId} />;
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<p>Carregando atendimento...</p>}>
      <NewOrderContent />
    </Suspense>
  );
}
