ALTER TABLE "TabPayment"
  ADD COLUMN "customerName" TEXT,
  ADD COLUMN "customerPhone" TEXT,
  ADD COLUMN "openedAt" TIMESTAMP(3),
  ADD COLUMN "tableName" TEXT,
  ADD COLUMN "itemsSnapshot" JSONB NOT NULL DEFAULT '[]';

-- Tab contains customer snapshots even if the registered number was reused.
UPDATE "TabPayment" p SET
  "customerName" = t."customerName",
  "customerPhone" = regexp_replace(t."customerPhone", '[^0-9]', '', 'g'),
  "tableName" = s."tableName",
  "itemsSnapshot" = COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', i.id, 'productName', i."productName", 'quantity', i.quantity,
      'amountInCents', share."amountInCents"
    ) ORDER BY i.id)
    FROM "OrderItemParticipant" share JOIN "OrderItem" i ON i.id = share."itemId"
    WHERE share."tabId" = t.id
  ), '[]'::jsonb)
FROM "Tab" t JOIN "ServiceSession" s ON s.id = t."sessionId"
WHERE t.id = p."tabId";

-- Only use the mutable registration when it still represents this closing.
UPDATE "TabPayment" p SET
  "customerName" = COALESCE(p."customerName", r."customerName"),
  "customerPhone" = COALESCE(p."customerPhone", regexp_replace(r."customerPhone", '[^0-9]', '', 'g')),
  "openedAt" = r."openedAt"
FROM "RegisteredTab" r WHERE r.number = p.number AND r."closedAt" = p."paidAt";

DROP INDEX "TabPayment_number_idx";
CREATE INDEX "TabPayment_number_paidAt_idx" ON "TabPayment"("number", "paidAt");
CREATE INDEX "TabPayment_customerPhone_idx" ON "TabPayment"("customerPhone");
