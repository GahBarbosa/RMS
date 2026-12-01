import { CashShiftProvider } from "@/features/checkout/CashShiftContext";
import { CheckoutWorkspace } from "@/features/checkout/CheckoutWorkspace";

export default function ManagerPage() { return <CashShiftProvider><CheckoutWorkspace manager /></CashShiftProvider>; }
