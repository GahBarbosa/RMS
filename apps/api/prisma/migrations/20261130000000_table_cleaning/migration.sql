CREATE TYPE "TableOccupancy" AS ENUM ('FREE', 'OCCUPIED', 'CLEANING');
ALTER TABLE "RestaurantTable" ADD COLUMN "occupancy" "TableOccupancy" NOT NULL DEFAULT 'FREE', ADD COLUMN "availableAt" TIMESTAMP(3);
