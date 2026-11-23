CREATE TABLE "Customer" (
 "id" UUID PRIMARY KEY, "name" TEXT NOT NULL, "phone" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "Customer_phone_key" ON "Customer"("phone");
CREATE INDEX "Customer_name_idx" ON "Customer"("name");
ALTER TABLE "RegisteredTab" ADD COLUMN "customerId" UUID REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TabPayment" ADD COLUMN "customerId" UUID REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "CustomerDebt" (
 "id" UUID PRIMARY KEY, "requestId" UUID NOT NULL UNIQUE, "customerId" UUID NOT NULL REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "closingId" UUID NOT NULL UNIQUE REFERENCES "TabPayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "amountInCents" INTEGER NOT NULL CHECK ("amountInCents" > 0), "paidInCents" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CustomerDebt_balance_check" CHECK ("paidInCents" >= 0 AND "paidInCents" <= "amountInCents")
);
CREATE INDEX "CustomerDebt_customerId_createdAt_idx" ON "CustomerDebt"("customerId", "createdAt");
CREATE TABLE "CustomerDebtReceipt" (
 "id" UUID PRIMARY KEY, "requestId" UUID NOT NULL UNIQUE,
 "debtId" UUID NOT NULL REFERENCES "CustomerDebt"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "amountInCents" INTEGER NOT NULL CHECK ("amountInCents" > 0), "method" "PaymentMethod" NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CustomerDebtReceipt_debtId_createdAt_idx" ON "CustomerDebtReceipt"("debtId", "createdAt");

CREATE INDEX "RegisteredTab_customerId_idx" ON "RegisteredTab"("customerId");
CREATE INDEX "TabPayment_customerId_paidAt_idx" ON "TabPayment"("customerId", "paidAt");
