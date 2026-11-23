ALTER TABLE "Order" ADD COLUMN "requestId" UUID, ADD COLUMN "requestHash" TEXT;
UPDATE "Order" AS o SET "requestId" = s."requestId", "requestHash" = s."requestHash"
FROM "ServiceSession" AS s WHERE o."sessionId" = s.id;
ALTER TABLE "Order" ALTER COLUMN "requestId" SET NOT NULL,
  ALTER COLUMN "requestHash" SET NOT NULL;
CREATE UNIQUE INDEX "Order_requestId_key" ON "Order" ("requestId");
CREATE INDEX "Tab_number_idx" ON "Tab" ("number");
