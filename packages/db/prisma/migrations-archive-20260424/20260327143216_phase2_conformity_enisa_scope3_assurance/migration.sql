-- CreateEnum
CREATE TYPE "AssuranceEngagementStatus" AS ENUM ('not_started', 'planning', 'fieldwork', 'review', 'completed', 'signed_off');

-- CreateEnum
CREATE TYPE "EnisaNotificationStatus" AS ENUM ('not_required', 'early_warning_pending', 'early_warning_sent', 'notification_pending', 'notification_sent', 'final_report_pending', 'final_report_sent', 'completed');

-- AlterTable AiConformityAssessment: add document generation fields
ALTER TABLE "AiConformityAssessment" ADD COLUMN "declarationS3Key" TEXT,
ADD COLUMN "evidenceS3Keys" TEXT[],
ADD COLUMN "signatory" TEXT,
ADD COLUMN "signatoryRole" TEXT,
ADD COLUMN "standardsApplied" TEXT[],
ADD COLUMN "technicalDocS3Key" TEXT;

-- AlterTable Product: add compliance checklist
ALTER TABLE "Product" ADD COLUMN "complianceChecklist" JSONB NOT NULL DEFAULT '[]';

-- AlterTable ProductVulnerability: add ENISA notification workflow
ALTER TABLE "ProductVulnerability" ADD COLUMN "enisaEarlyWarningAt" TIMESTAMP(3),
ADD COLUMN "enisaFinalReportAt" TIMESTAMP(3),
ADD COLUMN "enisaNotificationAt" TIMESTAMP(3),
ADD COLUMN "enisaStatus" "EnisaNotificationStatus" NOT NULL DEFAULT 'not_required';

-- CreateTable CsrdOwnScope3
CREATE TABLE "CsrdOwnScope3" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cos'::text),
    "reportingYear" INTEGER NOT NULL,
    "category" "Scope3Category" NOT NULL,
    "activityAmount" DOUBLE PRECISION NOT NULL,
    "activityUnit" TEXT NOT NULL,
    "emissionFactorKgCo2e" DOUBLE PRECISION NOT NULL,
    "emissionFactorSource" TEXT NOT NULL,
    "totalEmissionsTco2e" DOUBLE PRECISION NOT NULL,
    "calculationMethod" "GhgCalculationMethod" NOT NULL DEFAULT 'spend_based',
    "dataQuality" "EsgDataQuality" NOT NULL DEFAULT 'no_data',
    "isMaterialCategory" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "CsrdOwnScope3_pkey" PRIMARY KEY ("id")
);

-- CreateTable CsrdAssuranceEngagement
CREATE TABLE "CsrdAssuranceEngagement" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cae'::text),
    "reportingYear" INTEGER NOT NULL,
    "assuranceProvider" TEXT NOT NULL,
    "assuranceLevel" "CsrdAssuranceLevel" NOT NULL DEFAULT 'limited',
    "status" "AssuranceEngagementStatus" NOT NULL DEFAULT 'not_started',
    "scope" TEXT,
    "findings" JSONB,
    "certificateS3Key" TEXT,
    "engagementLetterS3Key" TEXT,
    "startDate" TIMESTAMP(3),
    "completedDate" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "CsrdAssuranceEngagement_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX "CsrdOwnScope3_organizationId_idx" ON "CsrdOwnScope3"("organizationId");
CREATE INDEX "CsrdOwnScope3_reportingYear_idx" ON "CsrdOwnScope3"("reportingYear");
CREATE UNIQUE INDEX "CsrdOwnScope3_organizationId_reportingYear_category_key" ON "CsrdOwnScope3"("organizationId", "reportingYear", "category");
CREATE INDEX "CsrdAssuranceEngagement_organizationId_idx" ON "CsrdAssuranceEngagement"("organizationId");
CREATE UNIQUE INDEX "CsrdAssuranceEngagement_organizationId_reportingYear_key" ON "CsrdAssuranceEngagement"("organizationId", "reportingYear");

-- ForeignKeys
ALTER TABLE "CsrdOwnScope3" ADD CONSTRAINT "CsrdOwnScope3_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CsrdAssuranceEngagement" ADD CONSTRAINT "CsrdAssuranceEngagement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
