CREATE TYPE "CashMovementKind" AS ENUM ('SUPPLY', 'WITHDRAWAL');
CREATE TABLE "CashShift" (
  "id" UUID NOT NULL PRIMARY KEY,
  "requestId" UUID NOT NULL UNIQUE,
  "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "employeeName" TEXT NOT NULL,
  "openingInCents" INTEGER NOT NULL CHECK ("openingInCents" >= 0),
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP(3),
  "closeRequestId" UUID UNIQUE,
  "expectedClosingInCents" INTEGER CHECK ("expectedClosingInCents" >= 0),
  "countedClosingInCents" INTEGER CHECK ("countedClosingInCents" >= 0),
  "differenceInCents" INTEGER,
  "closingNotes" TEXT,
  CONSTRAINT "CashShift_consistent_closing" CHECK (
    ("closedAt" IS NULL AND "closeRequestId" IS NULL AND "expectedClosingInCents" IS NULL AND "countedClosingInCents" IS NULL AND "differenceInCents" IS NULL)
    OR ("closedAt" IS NOT NULL AND "closeRequestId" IS NOT NULL AND "expectedClosingInCents" IS NOT NULL AND "countedClosingInCents" IS NOT NULL AND "differenceInCents" IS NOT NULL AND "differenceInCents" = "countedClosingInCents" - "expectedClosingInCents")
  )
);
CREATE UNIQUE INDEX "CashShift_one_open_per_employee" ON "CashShift"("employeeId") WHERE "closedAt" IS NULL;
CREATE INDEX "CashShift_employeeId_openedAt_idx" ON "CashShift"("employeeId", "openedAt");
CREATE TABLE "CashMovement" (
  "id" UUID NOT NULL PRIMARY KEY,
  "requestId" UUID NOT NULL UNIQUE,
  "cashShiftId" UUID NOT NULL REFERENCES "CashShift"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "kind" "CashMovementKind" NOT NULL,
  "amountInCents" INTEGER NOT NULL CHECK ("amountInCents" > 0),
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CashMovement_cashShiftId_createdAt_idx" ON "CashMovement"("cashShiftId", "createdAt");
ALTER TABLE "PaymentReceipt" ADD COLUMN "cashShiftId" UUID REFERENCES "CashShift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerDebtReceipt" ADD COLUMN "cashShiftId" UUID REFERENCES "CashShift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "PaymentReceipt_cashShiftId_method_idx" ON "PaymentReceipt"("cashShiftId", "method");
CREATE INDEX "CustomerDebtReceipt_cashShiftId_method_idx" ON "CustomerDebtReceipt"("cashShiftId", "method");
