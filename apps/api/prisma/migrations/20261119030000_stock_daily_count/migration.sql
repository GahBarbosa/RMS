ALTER TYPE "EmployeeRole" ADD VALUE 'STOCK';
ALTER TABLE "StockMovement" ADD COLUMN "requestId" UUID;
CREATE UNIQUE INDEX "StockMovement_requestId_key" ON "StockMovement"("requestId");
CREATE TABLE "StockDailyCount" (
 "id" UUID PRIMARY KEY, "requestId" UUID NOT NULL UNIQUE,
 "itemId" UUID NOT NULL REFERENCES "StockItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "day" DATE NOT NULL, "previousQuantity" INTEGER NOT NULL CHECK ("previousQuantity" >= 0),
 "countedQuantity" INTEGER NOT NULL CHECK ("countedQuantity" >= 0), "difference" INTEGER NOT NULL,
 "notes" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "StockDailyCount_difference_check" CHECK ("difference" = "countedQuantity" - "previousQuantity")
);
CREATE UNIQUE INDEX "StockDailyCount_itemId_day_key" ON "StockDailyCount"("itemId", "day");
CREATE INDEX "StockDailyCount_day_idx" ON "StockDailyCount"("day");
