-- AlterEnum
ALTER TYPE "EvidenceFormType" ADD VALUE 'confluence_page';

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "evidenceSnapshotRetentionMonths" INTEGER NOT NULL DEFAULT 36;
