import type { ReactNode } from 'react';
import { CashShiftProvider } from '@/features/checkout/CashShiftContext';
import { CashShiftGate } from '@/features/checkout/CashShiftGate';
export default function CashierLayout({ children }: { children: ReactNode }) {
  return <CashShiftProvider><CashShiftGate keepMounted>{children}</CashShiftGate></CashShiftProvider>;
}
