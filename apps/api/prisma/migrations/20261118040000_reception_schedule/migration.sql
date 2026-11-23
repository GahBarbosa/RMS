CREATE TYPE "ScheduleKind" AS ENUM ('RESERVATION','APPOINTMENT','EVENT');
CREATE TYPE "ScheduleStatus" AS ENUM ('PLANNED','CONFIRMED','COMPLETED','CANCELED');
CREATE TABLE "ScheduleEntry" (
"id" UUID NOT NULL PRIMARY KEY, "kind" "ScheduleKind" NOT NULL, "status" "ScheduleStatus" NOT NULL DEFAULT 'PLANNED',
"title" TEXT NOT NULL, "customerName" TEXT, "customerPhone" TEXT, "guestCount" INTEGER,
"tableId" TEXT REFERENCES "RestaurantTable"("id"), "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
"notes" TEXT, "createdById" UUID NOT NULL REFERENCES "Employee"("id"), "updatedById" UUID NOT NULL REFERENCES "Employee"("id"),
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CHECK ("endsAt" > "startsAt"), CHECK ("guestCount" IS NULL OR "guestCount" > 0)
);
CREATE INDEX "ScheduleEntry_startsAt_endsAt_idx" ON "ScheduleEntry"("startsAt","endsAt");
CREATE INDEX "ScheduleEntry_tableId_startsAt_idx" ON "ScheduleEntry"("tableId","startsAt");
