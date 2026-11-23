DROP INDEX "Tab_sessionId_number_key";
CREATE INDEX "Tab_sessionId_number_idx" ON "Tab"("sessionId", "number");
