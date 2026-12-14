-- CreateEnum
CREATE TYPE "AdoptionListingReportStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DISMISSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AdoptionStatus" ADD VALUE 'REVIEW_PENDING';
ALTER TYPE "AdoptionStatus" ADD VALUE 'BLOCKED';

-- DropIndex
DROP INDEX "Location_geography_idx";

-- CreateTable
CREATE TABLE "AdoptionListingReport" (
    "id" SERIAL NOT NULL,
    "petId" INTEGER NOT NULL,
    "reporterId" INTEGER NOT NULL,
    "details" VARCHAR(500) NOT NULL,
    "status" "AdoptionListingReportStatus" NOT NULL DEFAULT 'PENDING',
    "reviewerId" INTEGER,
    "reviewReason" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "AdoptionListingReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdoptionListingReport_status_createdAt_idx" ON "AdoptionListingReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AdoptionListingReport_petId_status_idx" ON "AdoptionListingReport"("petId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AdoptionListingReport_petId_reporterId_key" ON "AdoptionListingReport"("petId", "reporterId");

-- AddForeignKey
ALTER TABLE "AdoptionListingReport" ADD CONSTRAINT "AdoptionListingReport_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdoptionListingReport" ADD CONSTRAINT "AdoptionListingReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdoptionListingReport" ADD CONSTRAINT "AdoptionListingReport_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
