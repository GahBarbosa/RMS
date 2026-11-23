ALTER TABLE "Order" ADD COLUMN "createdById" UUID, ADD COLUMN "createdByName" TEXT;
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Employee"("id");
ALTER TABLE "OrderItem" ADD COLUMN "canceledAt" TIMESTAMP(3), ADD COLUMN "canceledById" UUID, ADD COLUMN "cancellationReason" TEXT;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_canceledById_fkey" FOREIGN KEY ("canceledById") REFERENCES "Employee"("id");
CREATE TABLE "PaymentReceipt" (
  "id" UUID NOT NULL PRIMARY KEY,
  "requestId" UUID NOT NULL,
  "number" TEXT NOT NULL,
  "openedAt" TIMESTAMP(3) NOT NULL,
  "amountInCents" INTEGER NOT NULL CHECK ("amountInCents" >= 0),
  "remainingInCents" INTEGER NOT NULL CHECK ("remainingInCents" >= 0),
  "closed" BOOLEAN NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "employeeId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("number") REFERENCES "RegisteredTab"("number"),
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
);
CREATE UNIQUE INDEX "PaymentReceipt_requestId_key" ON "PaymentReceipt"("requestId");
CREATE INDEX "PaymentReceipt_number_openedAt_idx" ON "PaymentReceipt"("number","openedAt");
