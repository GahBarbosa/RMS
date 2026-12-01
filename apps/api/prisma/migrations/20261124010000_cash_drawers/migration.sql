CREATE TABLE "CashDrawer" (
  "id" UUID NOT NULL PRIMARY KEY,
  "requestId" UUID NOT NULL UNIQUE,
  "name" TEXT NOT NULL UNIQUE,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "balanceInCents" INTEGER NOT NULL DEFAULT 0 CHECK ("balanceInCents" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "CashShift" ADD COLUMN "drawerId" UUID REFERENCES "CashDrawer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CashShift" ADD COLUMN "drawerName" TEXT;
ALTER TABLE "CashShift" ADD COLUMN "drawerAssignmentRequestId" UUID UNIQUE;
CREATE UNIQUE INDEX "CashShift_one_open_per_drawer" ON "CashShift"("drawerId") WHERE "closedAt" IS NULL AND "drawerId" IS NOT NULL;
CREATE INDEX "CashShift_drawerId_openedAt_idx" ON "CashShift"("drawerId", "openedAt");
CREATE TYPE "CashDrawerAdjustmentKind" AS ENUM ('INITIAL', 'BALANCE', 'WITHDRAWAL_CORRECTION');
CREATE TABLE "CashDrawerAdjustment" (
  "id" UUID NOT NULL PRIMARY KEY,
  "requestId" UUID NOT NULL UNIQUE,
  "drawerId" UUID NOT NULL REFERENCES "CashDrawer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "cashShiftId" UUID REFERENCES "CashShift"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "movementId" UUID REFERENCES "CashMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "employeeName" TEXT NOT NULL,
  "kind" "CashDrawerAdjustmentKind" NOT NULL,
  "previousBalanceInCents" INTEGER NOT NULL CHECK ("previousBalanceInCents" >= 0),
  "newBalanceInCents" INTEGER NOT NULL CHECK ("newBalanceInCents" >= 0),
  "deltaInCents" INTEGER NOT NULL,
  "revision" INTEGER CHECK ("revision" > 0),
  "correctedAmountInCents" INTEGER CHECK ("correctedAmountInCents" >= 0),
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("deltaInCents" = "newBalanceInCents" - "previousBalanceInCents")
);
CREATE INDEX "CashDrawerAdjustment_drawerId_createdAt_idx" ON "CashDrawerAdjustment"("drawerId", "createdAt");
CREATE INDEX "CashDrawerAdjustment_cashShiftId_idx" ON "CashDrawerAdjustment"("cashShiftId");
CREATE UNIQUE INDEX "CashDrawerAdjustment_movementId_revision_key" ON "CashDrawerAdjustment"("movementId", "revision");
CREATE INDEX "CashDrawerAdjustment_movementId_createdAt_idx" ON "CashDrawerAdjustment"("movementId", "createdAt");
