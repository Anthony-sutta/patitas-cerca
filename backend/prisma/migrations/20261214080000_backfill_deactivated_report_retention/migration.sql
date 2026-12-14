UPDATE "Report"
SET "deactivatedAt" = CURRENT_TIMESTAMP
WHERE "isActive" = FALSE
  AND "deactivatedAt" IS NULL;
