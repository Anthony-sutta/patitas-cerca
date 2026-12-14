ALTER TABLE "Report"
ADD COLUMN "deactivatedAt" TIMESTAMP(3);

ALTER TABLE "Pet"
ADD COLUMN "moderationBlockedAt" TIMESTAMP(3);

UPDATE "Pet"
SET "moderationBlockedAt" = CURRENT_TIMESTAMP
WHERE "adoptionStatus" = 'BLOCKED';

CREATE INDEX "Pet_adoptionStatus_moderationBlockedAt_idx"
ON "Pet"("adoptionStatus", "moderationBlockedAt");

CREATE INDEX "Report_isActive_deactivatedAt_idx"
ON "Report"("isActive", "deactivatedAt");
