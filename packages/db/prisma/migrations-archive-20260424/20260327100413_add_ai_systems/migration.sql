-- CreateEnum
CREATE TYPE "AiSystemProviderType" AS ENUM ('in_house', 'third_party', 'open_source', 'modified_third_party');

-- CreateEnum
CREATE TYPE "AiRiskCategory" AS ENUM ('not_classified', 'prohibited', 'high_risk', 'limited_risk', 'minimal_risk');

-- CreateEnum
CREATE TYPE "AiAnnexIiiCategory" AS ENUM ('biometric', 'critical_infrastructure', 'education_vocational', 'employment_workers', 'essential_services', 'law_enforcement', 'migration_asylum', 'justice_democracy');

-- CreateEnum
CREATE TYPE "AiSystemStatus" AS ENUM ('draft', 'in_review', 'active', 'retired', 'suspended');

-- CreateEnum
CREATE TYPE "AiConformityStatus" AS ENUM ('not_started', 'in_progress', 'compliant', 'non_compliant', 'exempt');

-- CreateEnum
CREATE TYPE "AiDocStatus" AS ENUM ('not_started', 'in_progress', 'complete', 'needs_update');

-- CreateEnum
CREATE TYPE "AiHumanOversightType" AS ENUM ('human_in_the_loop', 'human_on_the_loop', 'human_in_command', 'none');

-- CreateEnum
CREATE TYPE "AiConformityAssessmentType" AS ENUM ('internal', 'third_party', 'notified_body');

-- CreateEnum
CREATE TYPE "AiConformityAssessmentStatus" AS ENUM ('not_started', 'in_progress', 'passed', 'failed', 'expired');

-- AlterEnum
ALTER TYPE "AuditLogEntityType" ADD VALUE 'ai_system';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'ai_conformity_assessment';

-- AlterTable
ALTER TABLE "ICTIncident" ADD COLUMN "aiSystemId" TEXT;

-- AlterTable
ALTER TABLE "Risk" ADD COLUMN "aiSystemId" TEXT;

-- CreateTable
CREATE TABLE "AiSystem" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ais'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "provider" TEXT,
    "providerType" "AiSystemProviderType" NOT NULL DEFAULT 'third_party',
    "purpose" TEXT,
    "version" TEXT,
    "riskCategory" "AiRiskCategory" NOT NULL DEFAULT 'not_classified',
    "annexIiiCategory" "AiAnnexIiiCategory",
    "status" "AiSystemStatus" NOT NULL DEFAULT 'draft',
    "conformityStatus" "AiConformityStatus" NOT NULL DEFAULT 'not_started',
    "technicalDocStatus" "AiDocStatus" NOT NULL DEFAULT 'not_started',
    "euDatabaseRegistered" BOOLEAN NOT NULL DEFAULT false,
    "euDatabaseId" TEXT,
    "humanOversightType" "AiHumanOversightType",
    "transparencyObligationMet" BOOLEAN NOT NULL DEFAULT false,
    "deployedAt" TIMESTAMP(3),
    "lastAssessedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "AiSystem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiConformityAssessment" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aca'::text),
    "assessmentType" "AiConformityAssessmentType" NOT NULL DEFAULT 'internal',
    "status" "AiConformityAssessmentStatus" NOT NULL DEFAULT 'not_started',
    "steps" JSONB NOT NULL DEFAULT '[]',
    "declarationGenerated" BOOLEAN NOT NULL DEFAULT false,
    "declarationGeneratedAt" TIMESTAMP(3),
    "ceMarkingApplied" BOOLEAN NOT NULL DEFAULT false,
    "ceMarkingAppliedAt" TIMESTAMP(3),
    "notifiedBodyName" TEXT,
    "notifiedBodyId" TEXT,
    "certificateNumber" TEXT,
    "notes" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "aiSystemId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "AiConformityAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiSystem_organizationId_idx" ON "AiSystem"("organizationId");

-- CreateIndex
CREATE INDEX "AiSystem_riskCategory_idx" ON "AiSystem"("riskCategory");

-- CreateIndex
CREATE INDEX "AiSystem_status_idx" ON "AiSystem"("status");

-- CreateIndex
CREATE INDEX "AiConformityAssessment_aiSystemId_idx" ON "AiConformityAssessment"("aiSystemId");

-- CreateIndex
CREATE INDEX "AiConformityAssessment_organizationId_idx" ON "AiConformityAssessment"("organizationId");

-- AddForeignKey
ALTER TABLE "AiSystem" ADD CONSTRAINT "AiSystem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConformityAssessment" ADD CONSTRAINT "AiConformityAssessment_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConformityAssessment" ADD CONSTRAINT "AiConformityAssessment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
