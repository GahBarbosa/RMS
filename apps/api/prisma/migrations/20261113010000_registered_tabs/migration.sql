CREATE TABLE "RegisteredTab" (
    "number" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "RegisteredTab_pkey" PRIMARY KEY ("number"),
    CONSTRAINT "RegisteredTab_valid_number" CHECK ("number" ~ '^[0-9]{1,6}$')
);
