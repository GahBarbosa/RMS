ALTER TABLE "ScheduleEntry" ADD COLUMN "tableCount" INTEGER,
  ADD COLUMN "sectors" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ScheduleEntry" ADD CONSTRAINT "ScheduleEntry_tableCount_positive" CHECK ("tableCount" IS NULL OR "tableCount" > 0);
CREATE TABLE "_ScheduleTables" (
  "A" TEXT NOT NULL REFERENCES "RestaurantTable"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "B" UUID NOT NULL REFERENCES "ScheduleEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "_ScheduleTables_AB_pkey" PRIMARY KEY ("A", "B")
);
CREATE INDEX "_ScheduleTables_B_index" ON "_ScheduleTables"("B");
INSERT INTO "_ScheduleTables" ("A", "B") SELECT "tableId", "id" FROM "ScheduleEntry" WHERE "tableId" IS NOT NULL;
UPDATE "ScheduleEntry" SET "tableCount" = 1 WHERE "tableId" IS NOT NULL;
