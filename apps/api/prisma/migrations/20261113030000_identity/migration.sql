CREATE TYPE "EmployeeRole" AS ENUM ('MANAGER', 'RECEPTION', 'WAITER', 'BAR', 'KITCHEN');
CREATE TABLE "Employee" (
  "id" UUID PRIMARY KEY,
  "name" TEXT NOT NULL,
  "username" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "roles" "EmployeeRole"[] NOT NULL
);
CREATE TABLE "EmployeeSession" (
  "tokenHash" TEXT PRIMARY KEY,
  "employeeId" UUID NOT NULL REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "EmployeeSession_employeeId_idx" ON "EmployeeSession" ("employeeId");
