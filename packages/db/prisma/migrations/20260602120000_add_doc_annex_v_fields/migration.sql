-- EU Declaration of Conformity (Annex V, Regulation (EU) 2024/1689) fields.
-- All additive, nullable / defaulted — safe to run ahead of the new code.

-- AlterTable
ALTER TABLE "AiSystem" ADD COLUMN     "systemReference" TEXT,
ADD COLUMN     "processesPersonalData" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "providerAddress" TEXT,
ADD COLUMN     "authorisedRepName" TEXT,
ADD COLUMN     "authorisedRepAddress" TEXT;

-- AlterTable
ALTER TABLE "AiConformityAssessment" ADD COLUMN     "placeOfIssue" TEXT;
