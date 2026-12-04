-- CreateEnum
CREATE TYPE "EsrsVersion" AS ENUM ('esrs_2022', 'esrs_2027_amended');

-- CreateEnum
CREATE TYPE "EsgRating" AS ENUM ('a_prime', 'a', 'b_prime', 'b', 'c', 'd', 'not_rated');

-- CreateEnum
CREATE TYPE "EsgDataQuality" AS ENUM ('no_data', 'estimated', 'spend_based', 'average_data', 'hybrid', 'supplier_specific');

-- CreateEnum
CREATE TYPE "GhgCalculationMethod" AS ENUM ('spend_based', 'average_data', 'hybrid', 'supplier_specific');

-- CreateEnum
CREATE TYPE "Scope3Category" AS ENUM ('cat_1_purchased_goods', 'cat_2_capital_goods', 'cat_3_fuel_energy', 'cat_4_upstream_transport', 'cat_5_waste', 'cat_6_business_travel', 'cat_7_employee_commute', 'cat_8_upstream_leased', 'cat_9_downstream_transport', 'cat_10_processing', 'cat_11_use_of_sold', 'cat_12_end_of_life', 'cat_13_downstream_leased', 'cat_14_franchises', 'cat_15_investments');

-- CreateEnum
CREATE TYPE "SanctionsStatus" AS ENUM ('not_screened', 'clear', 'potential_match', 'confirmed_match', 'screened_manual');

-- CreateEnum
CREATE TYPE "LeiVerificationStatus" AS ENUM ('not_verified', 'pending', 'verified', 'invalid', 'lapsed');

-- CreateEnum
CREATE TYPE "DueDiligenceStatus" AS ENUM ('not_started', 'screened', 'in_progress', 'completed', 'remediation', 'terminated', 'excepted');

-- CreateEnum
CREATE TYPE "DmaStatus" AS ENUM ('not_started', 'in_progress', 'stakeholder_review', 'completed');

-- CreateEnum
CREATE TYPE "EsgEventType" AS ENUM ('sanctions_check_clear', 'sanctions_match_found', 'sanctions_confirmed', 'sanctions_cleared', 'lei_verified', 'lei_invalid', 'esg_data_enriched', 'scope3_calculated', 'due_diligence_started', 'due_diligence_completed', 'questionnaire_sent', 'questionnaire_submitted', 'questionnaire_reviewed', 'country_risk_updated', 'regulatory_flag_raised', 'manual_note');

-- CreateEnum
CREATE TYPE "CsrdQuestionnaireType" AS ENUM ('tier1_screening', 'full_due_diligence', 'vsme_basic', 'climate_specific');

-- CreateEnum
CREATE TYPE "CsrdQuestionnaireStatus" AS ENUM ('draft', 'sent', 'in_progress', 'submitted', 'under_review', 'completed', 'overdue', 'cancelled');

-- CreateEnum
CREATE TYPE "CsrdAnswerStatus" AS ENUM ('not_answered', 'answered', 'needs_clarification', 'accepted', 'rejected');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditLogEntityType" ADD VALUE 'esg_profile';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'dma_assessment';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'esg_monitoring_log';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'csrd_questionnaire';

-- CreateTable
CREATE TABLE "VendorEsgProfile" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('esg'::text),
    "vendorId" TEXT NOT NULL,
    "sanctionsStatus" "SanctionsStatus" NOT NULL DEFAULT 'not_screened',
    "sanctionsLastChecked" TIMESTAMP(3),
    "sanctionsMatchCount" INTEGER NOT NULL DEFAULT 0,
    "sanctionsMatchData" JSONB,
    "leiVerifiedAt" TIMESTAMP(3),
    "leiVerificationStatus" "LeiVerificationStatus" NOT NULL DEFAULT 'not_verified',
    "leiData" JSONB,
    "esgRating" "EsgRating",
    "esgRatingSource" TEXT,
    "esgRatingUpdatedAt" TIMESTAMP(3),
    "esgDataQuality" "EsgDataQuality" NOT NULL DEFAULT 'no_data',
    "wikidataId" TEXT,
    "wikirateData" JSONB,
    "wikirateUpdatedAt" TIMESTAMP(3),
    "dueDiligenceStatus" "DueDiligenceStatus" NOT NULL DEFAULT 'not_started',
    "dueDiligenceStarted" TIMESTAMP(3),
    "dueDiligenceCompleted" TIMESTAMP(3),
    "nextReviewDue" TIMESTAMP(3),
    "scope3TotalTco2e" DOUBLE PRECISION,
    "scope3ReportingYear" INTEGER,
    "scope3LastCalculated" TIMESTAMP(3),
    "scope3DataQuality" "EsgDataQuality" NOT NULL DEFAULT 'no_data',
    "countryRiskScore" DOUBLE PRECISION,
    "countryRiskUpdatedAt" TIMESTAMP(3),
    "hasLaborConcerns" BOOLEAN,
    "laborConcernsNotes" TEXT,
    "hasAntiCorruptionPolicy" BOOLEAN,
    "antiCorruptionPolicyUrl" TEXT,
    "hasPoliticalContributions" BOOLEAN,
    "hasWhistleblowerChannel" BOOLEAN,
    "corruptionRiskScore" DOUBLE PRECISION,
    "isValueChainCapped" BOOLEAN NOT NULL DEFAULT false,
    "employeeCount" INTEGER,
    "useVsmeBasicModule" BOOLEAN NOT NULL DEFAULT false,
    "internalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorEsgProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EsgMonitoringLog" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('esg_log'::text),
    "vendorId" TEXT NOT NULL,
    "eventType" "EsgEventType" NOT NULL,
    "summary" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "source" TEXT,
    "triggeredBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EsgMonitoringLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdDmaAssessment" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('dma'::text),
    "organizationId" TEXT NOT NULL,
    "reportingYear" INTEGER NOT NULL,
    "status" "DmaStatus" NOT NULL DEFAULT 'not_started',
    "topics" JSONB NOT NULL DEFAULT '{}',
    "methodologyNotes" TEXT,
    "stakeholderEngaged" BOOLEAN NOT NULL DEFAULT false,
    "stakeholderNotes" TEXT,
    "esrsVersion" "EsrsVersion" NOT NULL DEFAULT 'esrs_2022',
    "isInScopeForCsrd" BOOLEAN,
    "employeeCount" INTEGER,
    "annualTurnoverEur" DOUBLE PRECISION,
    "totalAssetsEur" DOUBLE PRECISION,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdDmaAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdScope3Inventory" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('s3i'::text),
    "vendorEsgProfileId" TEXT NOT NULL,
    "reportingYear" INTEGER NOT NULL,
    "category" "Scope3Category" NOT NULL,
    "activityAmount" DOUBLE PRECISION NOT NULL,
    "activityUnit" TEXT NOT NULL,
    "emissionFactorKgCo2e" DOUBLE PRECISION NOT NULL,
    "emissionFactorSource" TEXT NOT NULL,
    "totalEmissionsTco2e" DOUBLE PRECISION NOT NULL,
    "calculationMethod" "GhgCalculationMethod" NOT NULL DEFAULT 'spend_based',
    "dataQuality" "EsgDataQuality" NOT NULL DEFAULT 'no_data',
    "notes" TEXT,
    "isMaterialCategory" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdScope3Inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdVendorQuestionnaire" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cvq'::text),
    "vendorEsgProfileId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "questionnaireType" "CsrdQuestionnaireType" NOT NULL,
    "reportingYear" INTEGER NOT NULL,
    "status" "CsrdQuestionnaireStatus" NOT NULL DEFAULT 'draft',
    "sentToEmail" TEXT,
    "sentAt" TIMESTAMP(3),
    "reminderSentAt" TIMESTAMP(3),
    "dueDate" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "answeredQuestions" INTEGER NOT NULL DEFAULT 0,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdVendorQuestionnaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdQuestionnaireResponse" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cqr'::text),
    "questionnaireId" TEXT NOT NULL,
    "questionKey" TEXT NOT NULL,
    "questionText" TEXT NOT NULL,
    "esrsRef" TEXT,
    "answerText" TEXT,
    "answerNumeric" DOUBLE PRECISION,
    "answerBoolean" BOOLEAN,
    "answerUnit" TEXT,
    "evidenceS3Keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "evidenceNotes" TEXT,
    "status" "CsrdAnswerStatus" NOT NULL DEFAULT 'not_answered',
    "isFlagged" BOOLEAN NOT NULL DEFAULT false,
    "flagNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdQuestionnaireResponse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VendorEsgProfile_vendorId_key" ON "VendorEsgProfile"("vendorId");

-- CreateIndex
CREATE INDEX "VendorEsgProfile_vendorId_idx" ON "VendorEsgProfile"("vendorId");

-- CreateIndex
CREATE INDEX "VendorEsgProfile_sanctionsStatus_idx" ON "VendorEsgProfile"("sanctionsStatus");

-- CreateIndex
CREATE INDEX "VendorEsgProfile_dueDiligenceStatus_idx" ON "VendorEsgProfile"("dueDiligenceStatus");

-- CreateIndex
CREATE INDEX "VendorEsgProfile_esgRating_idx" ON "VendorEsgProfile"("esgRating");

-- CreateIndex
CREATE INDEX "EsgMonitoringLog_vendorId_idx" ON "EsgMonitoringLog"("vendorId");

-- CreateIndex
CREATE INDEX "EsgMonitoringLog_eventType_idx" ON "EsgMonitoringLog"("eventType");

-- CreateIndex
CREATE INDEX "EsgMonitoringLog_createdAt_idx" ON "EsgMonitoringLog"("createdAt");

-- CreateIndex
CREATE INDEX "CsrdDmaAssessment_organizationId_idx" ON "CsrdDmaAssessment"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdDmaAssessment_status_idx" ON "CsrdDmaAssessment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdDmaAssessment_organizationId_reportingYear_key" ON "CsrdDmaAssessment"("organizationId", "reportingYear");

-- CreateIndex
CREATE INDEX "CsrdScope3Inventory_vendorEsgProfileId_idx" ON "CsrdScope3Inventory"("vendorEsgProfileId");

-- CreateIndex
CREATE INDEX "CsrdScope3Inventory_reportingYear_idx" ON "CsrdScope3Inventory"("reportingYear");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdScope3Inventory_vendorEsgProfileId_reportingYear_catego_key" ON "CsrdScope3Inventory"("vendorEsgProfileId", "reportingYear", "category");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_vendorEsgProfileId_idx" ON "CsrdVendorQuestionnaire"("vendorEsgProfileId");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_organizationId_idx" ON "CsrdVendorQuestionnaire"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_status_idx" ON "CsrdVendorQuestionnaire"("status");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_questionnaireType_idx" ON "CsrdVendorQuestionnaire"("questionnaireType");

-- CreateIndex
CREATE INDEX "CsrdQuestionnaireResponse_questionnaireId_idx" ON "CsrdQuestionnaireResponse"("questionnaireId");

-- CreateIndex
CREATE INDEX "CsrdQuestionnaireResponse_questionKey_idx" ON "CsrdQuestionnaireResponse"("questionKey");

-- CreateIndex
CREATE INDEX "CsrdQuestionnaireResponse_esrsRef_idx" ON "CsrdQuestionnaireResponse"("esrsRef");

-- AddForeignKey
ALTER TABLE "VendorEsgProfile" ADD CONSTRAINT "VendorEsgProfile_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EsgMonitoringLog" ADD CONSTRAINT "EsgMonitoringLog_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdDmaAssessment" ADD CONSTRAINT "CsrdDmaAssessment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdScope3Inventory" ADD CONSTRAINT "CsrdScope3Inventory_vendorEsgProfileId_fkey" FOREIGN KEY ("vendorEsgProfileId") REFERENCES "VendorEsgProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdVendorQuestionnaire" ADD CONSTRAINT "CsrdVendorQuestionnaire_vendorEsgProfileId_fkey" FOREIGN KEY ("vendorEsgProfileId") REFERENCES "VendorEsgProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdVendorQuestionnaire" ADD CONSTRAINT "CsrdVendorQuestionnaire_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdQuestionnaireResponse" ADD CONSTRAINT "CsrdQuestionnaireResponse_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "CsrdVendorQuestionnaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;
