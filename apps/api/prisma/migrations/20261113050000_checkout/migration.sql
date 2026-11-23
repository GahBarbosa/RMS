ALTER TYPE "EmployeeRole" ADD VALUE 'CASHIER';
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'PIX', 'DEBIT', 'CREDIT');
CREATE TABLE "TabPayment" (
  id UUID PRIMARY KEY,
  number TEXT NOT NULL REFERENCES "RegisteredTab"(number) ON UPDATE CASCADE,
  "tabId" UUID UNIQUE REFERENCES "Tab"(id) ON DELETE SET NULL ON UPDATE CASCADE,
  "employeeId" UUID NOT NULL REFERENCES "Employee"(id) ON UPDATE CASCADE,
  "amountInCents" INTEGER NOT NULL CHECK ("amountInCents" >= 0),
  method "PaymentMethod" NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TabPayment_number_idx" ON "TabPayment"(number);
