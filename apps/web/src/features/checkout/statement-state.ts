export type PaymentMethod = "CASH" | "PIX" | "DEBIT" | "CREDIT";
export type CheckoutItem = {
  id: string; productName: string; quantity: number; amountInCents: number;
  waiterName?: string | null; orderedAt?: string; participants?: string[];
};
export type Statement = {
  customerId?: string | null;
  number: string; customerName?: string | null; customerPhone?: string | null; table?: string;
  openedAt: string; amountInCents: number; paidInCents: number; remainingInCents: number;
  payments: { amountInCents: number; method: PaymentMethod; createdAt: string }[];
  items: CheckoutItem[];
};
type StatementInput = Omit<Statement, "payments" | "paidInCents" | "remainingInCents"> &
  Partial<Pick<Statement, "payments" | "paidInCents" | "remainingInCents">>;

export function normalizeStatement(statement: StatementInput): Statement {
  const payments = Array.isArray(statement.payments) ? statement.payments : [];
  const paidInCents = statement.paidInCents ?? payments.reduce((total, payment) => total + payment.amountInCents, 0);
  return {
    ...statement, payments, paidInCents,
    remainingInCents: statement.remainingInCents ?? statement.amountInCents - paidInCents,
  };
}

export type PartialPaymentResponse = { remainingInCents: number; statement?: StatementInput };
export function afterPartialPayment(previous: StatementInput, response: PartialPaymentResponse): Statement {
  if (response.statement) return normalizeStatement(response.statement);
  // Compatibility with a response without the updated statement; keep the confirmed balance.
  return normalizeStatement({
    ...previous,
    paidInCents: previous.amountInCents - response.remainingInCents,
    remainingInCents: response.remainingInCents,
  });
}
