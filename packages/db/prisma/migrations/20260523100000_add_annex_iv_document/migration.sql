-- Annex IV technical documentation (EU AI Act Art. 11).
-- One row per AiSystem (1:1). Nine flexible JSON columns hold the Annex IV
-- sections; aiBomJson holds the machine-readable Bill of Materials (JSON-LD).
-- Status flow: draft → in_review → complete → (optional: needs_update on
-- substantive change) → archived.

-- CreateEnum
CREATE TYPE "AnnexIvStatus" AS ENUM ('draft', 'in_review', 'complete', 'needs_update', 'archived');

-- CreateTable
CREATE TABLE "AnnexIvDocument" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('axiv'::text),
    "aiSystemId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "AnnexIvStatus" NOT NULL DEFAULT 'draft',
    "generalDescription" JSONB,
    "detailedDescription" JSONB,
    "monitoringControlling" JSONB,
    "performanceLimitations" JSONB,
    "riskManagement" JSONB,
    "changesMade" JSONB,
    "standardsApplied" JSONB,
    "euDeclaration" JSONB,
    "postMarketMonitoring" JSONB,
    "aiBomJson" JSONB,
    "aiBomGeneratedAt" TIMESTAMP(3),
    "gitRepoUrl" TEXT,
    "gitCommitSha" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "AnnexIvDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnnexIvDocument_aiSystemId_key" ON "AnnexIvDocument"("aiSystemId");

-- CreateIndex
CREATE INDEX "AnnexIvDocument_organizationId_status_idx" ON "AnnexIvDocument"("organizationId", "status");

-- AddForeignKey
ALTER TABLE "AnnexIvDocument" ADD CONSTRAINT "AnnexIvDocument_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnexIvDocument" ADD CONSTRAINT "AnnexIvDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
