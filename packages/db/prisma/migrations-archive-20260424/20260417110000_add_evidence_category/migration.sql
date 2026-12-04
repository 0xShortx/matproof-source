-- CreateEnum
CREATE TYPE "EvidenceCategory" AS ENUM ('documentation', 'operational', 'configuration', 'testing', 'certification', 'automated');

-- AlterTable
ALTER TABLE "EvidenceSubmission" ADD COLUMN "category" "EvidenceCategory",
ADD COLUMN "validUntil" TIMESTAMP(3);
