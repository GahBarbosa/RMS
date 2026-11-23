CREATE TYPE "Station" AS ENUM ('BAR', 'KITCHEN');
CREATE TYPE "ProductionStatus" AS ENUM ('PENDING', 'PREPARING', 'READY', 'DELIVERED');
ALTER TABLE "Product" ADD COLUMN "station" "Station" NOT NULL DEFAULT 'KITCHEN';
UPDATE "Product" SET "station" = 'BAR' WHERE id IN ('beer-01', 'soda-01');
ALTER TABLE "OrderItem" ADD COLUMN "station" "Station" NOT NULL DEFAULT 'KITCHEN',
  ADD COLUMN "productionStatus" "ProductionStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "completedAt" TIMESTAMP(3);
UPDATE "OrderItem" AS item SET "station" = p."station" FROM "Product" p WHERE p.id = item."productId";
CREATE TABLE "StockItem" (
  id UUID PRIMARY KEY, name TEXT NOT NULL UNIQUE, unit TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  minimum INTEGER NOT NULL DEFAULT 0 CHECK (minimum >= 0)
);
CREATE TABLE "StockMovement" (
  id UUID PRIMARY KEY, "itemId" UUID NOT NULL REFERENCES "StockItem"(id) ON UPDATE CASCADE,
  "employeeId" UUID NOT NULL REFERENCES "Employee"(id) ON UPDATE CASCADE,
  delta INTEGER NOT NULL CHECK (delta <> 0), reason TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StockMovement_itemId_createdAt_idx" ON "StockMovement" ("itemId", "createdAt");
