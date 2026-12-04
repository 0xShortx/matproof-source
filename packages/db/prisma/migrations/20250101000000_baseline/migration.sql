-- CreateExtension (required before custom function uses gen_random_bytes)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Custom function: generate a sortable, prefixed CUID-like ID. Used as the
-- default for most @id columns (e.g. "obil_..." for OrganizationBilling).
-- Defined once here so the baseline migration is self-contained and replays
-- cleanly on a fresh shadow database.
CREATE OR REPLACE FUNCTION generate_prefixed_cuid(prefix text)
RETURNS text AS $$
DECLARE
    timestamp_hex text;
    random_hex text;
BEGIN
    timestamp_hex = LOWER(TO_HEX(EXTRACT(EPOCH FROM NOW())::BIGINT));
    random_hex = encode(gen_random_bytes(8), 'hex');
    RETURN prefix || '_' || timestamp_hex || random_hex;
END;
$$ LANGUAGE plpgsql;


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

-- CreateEnum
CREATE TYPE "AttachmentEntityType" AS ENUM ('task', 'vendor', 'risk', 'comment', 'trust_nda', 'task_item', 'corrective_action');

-- CreateEnum
CREATE TYPE "AttachmentType" AS ENUM ('image', 'video', 'audio', 'document', 'other');

-- CreateEnum
CREATE TYPE "AuditProgramStatus" AS ENUM ('planned', 'active', 'completed', 'archived');

-- CreateEnum
CREATE TYPE "AuditProgramFrequency" AS ENUM ('annual', 'semi_annual', 'quarterly', 'one_time');

-- CreateEnum
CREATE TYPE "AuditPlanStatus" AS ENUM ('draft', 'planning', 'fieldwork', 'reporting', 'review', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "AuditorAssignmentRole" AS ENUM ('lead_auditor', 'field_auditor', 'reviewer');

-- CreateEnum
CREATE TYPE "WorkpaperStatus" AS ENUM ('draft', 'in_progress', 'completed', 'reviewed');

-- CreateEnum
CREATE TYPE "AuditReportType" AS ENUM ('soc2_type1', 'soc2_type2', 'iso27001', 'dora', 'custom');

-- CreateEnum
CREATE TYPE "AuditReportStatus" AS ENUM ('draft', 'in_review', 'approved', 'published', 'archived');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('owner', 'admin', 'auditor', 'employee', 'contractor');

-- CreateEnum
CREATE TYPE "PolicyStatus" AS ENUM ('draft', 'published', 'needs_review');

-- CreateEnum
CREATE TYPE "EvidenceAutomationRunStatus" AS ENUM ('pending', 'running', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "EvidenceAutomationTrigger" AS ENUM ('manual', 'scheduled', 'api');

-- CreateEnum
CREATE TYPE "EvidenceAutomationEvaluationStatus" AS ENUM ('pass', 'fail');

-- CreateEnum
CREATE TYPE "BrowserAutomationEvaluationStatus" AS ENUM ('pass', 'fail');

-- CreateEnum
CREATE TYPE "BrowserAutomationRunStatus" AS ENUM ('pending', 'running', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "CommentEntityType" AS ENUM ('task', 'vendor', 'risk', 'policy', 'corrective_action', 'ict_incident');

-- CreateEnum
CREATE TYPE "CorrectiveActionStatus" AS ENUM ('draft', 'open', 'in_progress', 'pending_verification', 'verified', 'closed');

-- CreateEnum
CREATE TYPE "CorrectiveActionPriority" AS ENUM ('urgent', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "CAPEvidenceLinkEntityType" AS ENUM ('task', 'attachment', 'automation_run', 'integration_check');

-- CreateEnum
CREATE TYPE "EsrsStandard" AS ENUM ('esrs_2', 'esrs_e1', 'esrs_e2', 'esrs_e3', 'esrs_e4', 'esrs_e5', 'esrs_s1', 'esrs_s2', 'esrs_s3', 'esrs_s4', 'esrs_g1');

-- CreateEnum
CREATE TYPE "CsrdDisclosureStatus" AS ENUM ('not_started', 'in_progress', 'draft', 'under_review', 'approved', 'published');

-- CreateEnum
CREATE TYPE "AssuranceEngagementStatus" AS ENUM ('not_started', 'planning', 'fieldwork', 'review', 'completed', 'signed_off');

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
CREATE TYPE "CsrdQuestionnaireType" AS ENUM ('tier1_screening', 'full_due_diligence', 'vsme_basic', 'climate_specific', 'communities_consumers', 'general_disclosures', 'own_operations_environment');

-- CreateEnum
CREATE TYPE "CsrdQuestionnaireStatus" AS ENUM ('draft', 'sent', 'in_progress', 'submitted', 'under_review', 'completed', 'overdue', 'cancelled');

-- CreateEnum
CREATE TYPE "CsrdAnswerStatus" AS ENUM ('not_answered', 'answered', 'needs_clarification', 'accepted', 'rejected');

-- CreateEnum
CREATE TYPE "CsrdWave" AS ENUM ('wave_1', 'wave_2', 'wave_3', 'wave_4', 'omnibus_amended');

-- CreateEnum
CREATE TYPE "CsrdAssuranceLevel" AS ENUM ('limited', 'reasonable');

-- CreateEnum
CREATE TYPE "CsrdDeadlineStatus" AS ENUM ('not_started', 'planning', 'data_collection', 'reporting', 'under_assurance', 'filed');

-- CreateEnum
CREATE TYPE "EvidenceSubmissionStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "EvidenceCategory" AS ENUM ('documentation', 'operational', 'configuration', 'testing', 'certification', 'automated');

-- CreateEnum
CREATE TYPE "EvidenceFormType" AS ENUM ('board_meeting', 'it_leadership_meeting', 'risk_committee_meeting', 'meeting', 'access_request', 'whistleblower_report', 'penetration_test', 'rbac_matrix', 'infrastructure_inventory', 'employee_performance_evaluation');

-- CreateEnum
CREATE TYPE "FindingType" AS ENUM ('soc2', 'iso27001', 'dora', 'gdpr', 'hipaa', 'pci_dss', 'nis2');

-- CreateEnum
CREATE TYPE "FindingSeverity" AS ENUM ('critical', 'high', 'medium', 'low', 'informational');

-- CreateEnum
CREATE TYPE "FindingStatus" AS ENUM ('open', 'ready_for_review', 'needs_revision', 'closed');

-- CreateEnum
CREATE TYPE "ICTIncidentStatus" AS ENUM ('open', 'detected', 'investigating', 'contained', 'resolved', 'closed');

-- CreateEnum
CREATE TYPE "ICTIncidentSeverity" AS ENUM ('critical', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "ICTIncidentCategory" AS ENUM ('cyber_attack', 'system_failure', 'data_breach', 'third_party', 'human_error', 'natural_disaster', 'other');

-- CreateEnum
CREATE TYPE "IntegrationConnectionStatus" AS ENUM ('pending', 'active', 'error', 'paused', 'disconnected');

-- CreateEnum
CREATE TYPE "IntegrationRunJobType" AS ENUM ('full_sync', 'delta_sync', 'webhook', 'manual', 'test_connection');

-- CreateEnum
CREATE TYPE "IntegrationRunStatus" AS ENUM ('pending', 'running', 'success', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "IntegrationFindingSeverity" AS ENUM ('info', 'low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "IntegrationFindingStatus" AS ENUM ('open', 'resolved', 'ignored');

-- CreateEnum
CREATE TYPE "KnowledgeBaseDocumentProcessingStatus" AS ENUM ('pending', 'processing', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "OrgChartType" AS ENUM ('interactive', 'uploaded');

-- CreateEnum
CREATE TYPE "PolicyDisplayFormat" AS ENUM ('EDITOR', 'PDF');

-- CreateEnum
CREATE TYPE "PolicyVisibility" AS ENUM ('ALL', 'DEPARTMENT');

-- CreateEnum
CREATE TYPE "CraProductClass" AS ENUM ('default_class', 'class_i', 'class_ii', 'critical');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('draft', 'in_development', 'released', 'end_of_life', 'withdrawn');

-- CreateEnum
CREATE TYPE "ProductConformityStatus" AS ENUM ('not_started', 'in_progress', 'compliant', 'non_compliant', 'exempt');

-- CreateEnum
CREATE TYPE "SbomFormat" AS ENUM ('cyclonedx', 'spdx', 'swid');

-- CreateEnum
CREATE TYPE "VulnSeverity" AS ENUM ('critical', 'high', 'medium', 'low', 'none', 'unknown');

-- CreateEnum
CREATE TYPE "VulnStatus" AS ENUM ('open', 'investigating', 'patched', 'mitigated', 'accepted', 'false_positive');

-- CreateEnum
CREATE TYPE "VexStatus" AS ENUM ('not_affected', 'affected', 'fixed', 'under_investigation');

-- CreateEnum
CREATE TYPE "EnisaNotificationStatus" AS ENUM ('not_required', 'early_warning_pending', 'early_warning_sent', 'notification_pending', 'notification_sent', 'final_report_pending', 'final_report_sent', 'completed');

-- CreateEnum
CREATE TYPE "QuestionnaireStatus" AS ENUM ('parsing', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "QuestionnaireAnswerStatus" AS ENUM ('untouched', 'generated', 'manual');

-- CreateEnum
CREATE TYPE "RiskTreatmentType" AS ENUM ('accept', 'avoid', 'mitigate', 'transfer');

-- CreateEnum
CREATE TYPE "RiskCategory" AS ENUM ('customer', 'fraud', 'governance', 'operations', 'other', 'people', 'regulatory', 'reporting', 'resilience', 'technology', 'vendor_management');

-- CreateEnum
CREATE TYPE "RiskStatus" AS ENUM ('open', 'pending', 'closed', 'archived');

-- CreateEnum
CREATE TYPE "AuditLogEntityType" AS ENUM ('organization', 'framework', 'requirement', 'control', 'policy', 'task', 'people', 'risk', 'vendor', 'tests', 'integration', 'trust', 'finding', 'corrective_action', 'audit_program', 'audit_plan', 'audit_report', 'ict_incident', 'esg_profile', 'dma_assessment', 'esg_monitoring_log', 'csrd_questionnaire', 'ai_system', 'ai_conformity_assessment', 'product', 'sbom', 'product_vulnerability', 'csrd_disclosure', 'csrd_governance', 'csrd_own_ghg');

-- CreateEnum
CREATE TYPE "Departments" AS ENUM ('none', 'admin', 'gov', 'hr', 'it', 'itsm', 'qms');

-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('monthly', 'quarterly', 'yearly');

-- CreateEnum
CREATE TYPE "Likelihood" AS ENUM ('very_unlikely', 'unlikely', 'possible', 'likely', 'very_likely');

-- CreateEnum
CREATE TYPE "Impact" AS ENUM ('insignificant', 'minor', 'moderate', 'major', 'severe');

-- CreateEnum
CREATE TYPE "CustomerPlan" AS ENUM ('free', 'starter', 'professional', 'enterprise');

-- CreateEnum
CREATE TYPE "SOADocumentStatus" AS ENUM ('draft', 'in_progress', 'needs_review', 'completed');

-- CreateEnum
CREATE TYPE "SOAAnswerStatus" AS ENUM ('untouched', 'generated', 'manual');

-- CreateEnum
CREATE TYPE "TaskItemStatus" AS ENUM ('todo', 'in_progress', 'in_review', 'done', 'canceled');

-- CreateEnum
CREATE TYPE "TaskItemPriority" AS ENUM ('urgent', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "TaskItemEntityType" AS ENUM ('vendor', 'risk');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('todo', 'in_progress', 'in_review', 'done', 'not_relevant', 'failed');

-- CreateEnum
CREATE TYPE "TaskFrequency" AS ENUM ('daily', 'weekly', 'monthly', 'quarterly', 'yearly');

-- CreateEnum
CREATE TYPE "TaskAutomationStatus" AS ENUM ('AUTOMATED', 'MANUAL');

-- CreateEnum
CREATE TYPE "TrustStatus" AS ENUM ('draft', 'published');

-- CreateEnum
CREATE TYPE "FrameworkStatus" AS ENUM ('started', 'in_progress', 'compliant');

-- CreateEnum
CREATE TYPE "TrustFramework" AS ENUM ('iso_27001', 'iso_42001', 'gdpr', 'hipaa', 'soc2_type1', 'soc2_type2', 'pci_dss', 'nen_7510', 'iso_9001');

-- CreateEnum
CREATE TYPE "TrustAccessRequestStatus" AS ENUM ('under_review', 'approved', 'denied', 'canceled');

-- CreateEnum
CREATE TYPE "TrustAccessGrantStatus" AS ENUM ('active', 'expired', 'revoked');

-- CreateEnum
CREATE TYPE "TrustNDAStatus" AS ENUM ('pending', 'signed', 'void');

-- CreateEnum
CREATE TYPE "VendorCategory" AS ENUM ('cloud', 'infrastructure', 'software_as_a_service', 'finance', 'marketing', 'sales', 'hr', 'other');

-- CreateEnum
CREATE TYPE "VendorStatus" AS ENUM ('not_assessed', 'in_progress', 'assessed');

-- CreateEnum
CREATE TYPE "VendorCriticality" AS ENUM ('critical', 'important', 'standard');

-- CreateEnum
CREATE TYPE "ExitStrategyStatus" AS ENUM ('not_started', 'in_progress', 'documented', 'tested');

-- CreateTable
CREATE TABLE "AiAgentCredential" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aac'::text),
    "organizationId" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "encryptedPayload" JSONB NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiAgentCredential_pkey" PRIMARY KEY ("id")
);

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
    "isGpaiModel" BOOLEAN NOT NULL DEFAULT false,
    "gpaiHasSystemicRisk" BOOLEAN NOT NULL DEFAULT false,
    "gpaiEstimatedFlops" TEXT,
    "gpaiModelCardUrl" TEXT,
    "gpaiTrainingDataSummary" TEXT,
    "gpaiCopyrightPolicy" BOOLEAN NOT NULL DEFAULT false,
    "postMarketMonitoringEnabled" BOOLEAN NOT NULL DEFAULT false,
    "postMarketMonitoringPlan" JSONB,
    "nextMonitoringReviewAt" TIMESTAMP(3),
    "lastMonitoringReviewAt" TIMESTAMP(3),
    "classificationSuggestion" JSONB,
    "classificationConfidence" DOUBLE PRECISION,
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
    "evidenceS3Keys" TEXT[],
    "declarationS3Key" TEXT,
    "technicalDocS3Key" TEXT,
    "signatory" TEXT,
    "signatoryRole" TEXT,
    "standardsApplied" TEXT[],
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

-- CreateTable
CREATE TABLE "Attachment" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('att'::text),
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "type" "AttachmentType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityType" "AttachmentEntityType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "commentId" TEXT,

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditProgram" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('apr'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "AuditProgramStatus" NOT NULL DEFAULT 'planned',
    "frequency" "AuditProgramFrequency" NOT NULL DEFAULT 'annual',
    "year" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "frameworkId" TEXT,
    "leadAuditorId" TEXT,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "AuditProgram_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditPlan" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('apl'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "AuditPlanStatus" NOT NULL DEFAULT 'draft',
    "scope" TEXT,
    "objectives" TEXT,
    "methodology" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "fieldworkStart" TIMESTAMP(3),
    "fieldworkEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "auditProgramId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "AuditPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditorAssignment" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aas'::text),
    "role" "AuditorAssignmentRole" NOT NULL,
    "area" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auditPlanId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,

    CONSTRAINT "AuditorAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditPlanFinding" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('apf'::text),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auditPlanId" TEXT NOT NULL,
    "findingId" TEXT NOT NULL,

    CONSTRAINT "AuditPlanFinding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Workpaper" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('wkp'::text),
    "title" TEXT NOT NULL,
    "description" TEXT,
    "area" TEXT NOT NULL,
    "status" "WorkpaperStatus" NOT NULL DEFAULT 'draft',
    "content" JSONB,
    "conclusion" TEXT,
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "auditPlanId" TEXT NOT NULL,
    "preparedById" TEXT NOT NULL,
    "reviewedById" TEXT,

    CONSTRAINT "Workpaper_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditReport" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('arp'::text),
    "title" TEXT NOT NULL,
    "type" "AuditReportType" NOT NULL DEFAULT 'custom',
    "status" "AuditReportStatus" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 1,
    "executiveSummary" TEXT,
    "scope" TEXT,
    "methodology" TEXT,
    "systemDescription" TEXT,
    "controlEnvironment" TEXT,
    "findingsSummary" TEXT,
    "recommendations" TEXT,
    "conclusion" TEXT,
    "appendices" JSONB,
    "auditPeriodStart" TIMESTAMP(3),
    "auditPeriodEnd" TIMESTAMP(3),
    "reportDate" TIMESTAMP(3),
    "pdfUrl" TEXT,
    "generatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "auditPlanId" TEXT,
    "organizationId" TEXT NOT NULL,
    "preparedById" TEXT NOT NULL,
    "approvedById" TEXT,

    CONSTRAINT "AuditReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportFinding" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rpf'::text),
    "includeInReport" BOOLEAN NOT NULL DEFAULT true,
    "reportNote" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auditReportId" TEXT NOT NULL,
    "findingId" TEXT NOT NULL,

    CONSTRAINT "ReportFinding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('usr'::text),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastLogin" TIMESTAMP(3),
    "emailNotificationsUnsubscribed" BOOLEAN NOT NULL DEFAULT false,
    "emailPreferences" JSONB DEFAULT '{"policyNotifications":true,"taskReminders":true,"weeklyTaskDigest":true,"unassignedItemsNotifications":true}',
    "isPlatformAdmin" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeTrainingVideoCompletion" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('evc'::text),
    "completedAt" TIMESTAMP(3),
    "videoId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,

    CONSTRAINT "EmployeeTrainingVideoCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ses'::text),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,
    "activeOrganizationId" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('acc'::text),
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ver'::text),
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jwks" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('jwk'::text),
    "publicKey" TEXT NOT NULL,
    "privateKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "jwks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('mem'::text),
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobTitle" TEXT,
    "department" "Departments" NOT NULL DEFAULT 'none',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deactivated" BOOLEAN NOT NULL DEFAULT false,
    "fleetDmLabelId" INTEGER,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('inv'::text),
    "organizationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "inviterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceAutomationRun" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ear'::text),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "evidenceAutomationId" TEXT NOT NULL,
    "status" "EvidenceAutomationRunStatus" NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "success" BOOLEAN,
    "error" TEXT,
    "logs" JSONB,
    "output" JSONB,
    "evaluationStatus" "EvidenceAutomationEvaluationStatus",
    "evaluationReason" TEXT,
    "screenshotUrl" TEXT,
    "videoUrl" TEXT,
    "triggeredBy" "EvidenceAutomationTrigger" NOT NULL DEFAULT 'scheduled',
    "runDuration" INTEGER,
    "version" INTEGER,
    "taskId" TEXT,

    CONSTRAINT "EvidenceAutomationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceAutomationVersion" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('eav'::text),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "evidenceAutomationId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "scriptKey" TEXT NOT NULL,
    "publishedBy" TEXT,
    "changelog" TEXT,

    CONSTRAINT "EvidenceAutomationVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceAutomation" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aut'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "chatHistory" TEXT,
    "evaluationCriteria" TEXT,
    "taskId" TEXT NOT NULL,

    CONSTRAINT "EvidenceAutomation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrowserbaseContext" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('bbc'::text),
    "organizationId" TEXT NOT NULL,
    "contextId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrowserbaseContext_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrowserAutomation" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('bau'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "taskId" TEXT NOT NULL,
    "targetUrl" TEXT NOT NULL,
    "instruction" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "schedule" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrowserAutomation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrowserAutomationRun" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('bar'::text),
    "automationId" TEXT NOT NULL,
    "status" "BrowserAutomationRunStatus" NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "screenshotUrl" TEXT,
    "evaluationStatus" "BrowserAutomationEvaluationStatus",
    "evaluationReason" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrowserAutomationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cmt'::text),
    "content" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityType" "CommentEntityType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "authorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Context" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ctx'::text),
    "organizationId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "tags" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Context_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlDocumentType" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cdt'::text),
    "controlId" TEXT NOT NULL,
    "formType" "EvidenceFormType" NOT NULL,

    CONSTRAINT "ControlDocumentType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Control" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ctl'::text),
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "lastReviewDate" TIMESTAMP(3),
    "nextReviewDate" TIMESTAMP(3),
    "organizationId" TEXT NOT NULL,
    "controlTemplateId" TEXT,

    CONSTRAINT "Control_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorrectiveAction" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cap'::text),
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "CorrectiveActionStatus" NOT NULL DEFAULT 'draft',
    "priority" "CorrectiveActionPriority" NOT NULL DEFAULT 'medium',
    "rootCause" TEXT,
    "plannedAction" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verificationNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "findingId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "createdById" TEXT NOT NULL,
    "verifiedById" TEXT,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "CorrectiveAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CAPEvidenceLink" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cel'::text),
    "entityType" "CAPEvidenceLinkEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "correctiveActionId" TEXT NOT NULL,

    CONSTRAINT "CAPEvidenceLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdDisclosure" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('csd'::text),
    "esrsStandard" "EsrsStandard" NOT NULL,
    "disclosureRef" TEXT NOT NULL,
    "disclosureTitle" TEXT,
    "narrativeResponse" TEXT,
    "dataPoints" JSONB,
    "xbrlTags" JSONB,
    "esrsParagraph" TEXT,
    "requiredDataPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isQuantitative" BOOLEAN NOT NULL DEFAULT false,
    "status" "CsrdDisclosureStatus" NOT NULL DEFAULT 'not_started',
    "evidenceS3Keys" TEXT[],
    "evidenceNotes" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "reportingYear" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "CsrdDisclosure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdGovernance" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('csg'::text),
    "reportingYear" INTEGER NOT NULL,
    "boardHasSustainabilityOversight" BOOLEAN NOT NULL DEFAULT false,
    "sustainabilityCommitteeExists" BOOLEAN NOT NULL DEFAULT false,
    "boardSustainabilityExpertise" TEXT,
    "sustainabilityIntegratedInStrategy" BOOLEAN NOT NULL DEFAULT false,
    "strategyNotes" TEXT,
    "sustainabilityLinkedIncentives" BOOLEAN NOT NULL DEFAULT false,
    "incentiveDetails" TEXT,
    "dueDiligenceProcessExists" BOOLEAN NOT NULL DEFAULT false,
    "dueDiligenceDescription" TEXT,
    "sustainabilityRisksInERM" BOOLEAN NOT NULL DEFAULT false,
    "ermIntegrationNotes" TEXT,
    "stakeholderEngagementProcess" TEXT,
    "materialImpactsDescription" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "CsrdGovernance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdOwnGhg" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cog'::text),
    "reportingYear" INTEGER NOT NULL,
    "scope1Total" DOUBLE PRECISION,
    "scope1Sources" JSONB,
    "scope1Method" TEXT,
    "scope2LocationBased" DOUBLE PRECISION,
    "scope2MarketBased" DOUBLE PRECISION,
    "scope2Sources" JSONB,
    "scope2Method" TEXT,
    "reductionTargetPct" DOUBLE PRECISION,
    "reductionTargetYear" INTEGER,
    "baselineYear" INTEGER,
    "baselineEmissions" DOUBLE PRECISION,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifierName" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "methodologyNotes" TEXT,
    "exclusionNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "CsrdOwnGhg_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

-- CreateTable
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
    "aiSuggestion" JSONB,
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
    "supplierAccessToken" TEXT,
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
    "questionType" TEXT NOT NULL DEFAULT 'text',
    "esrsRef" TEXT,
    "answerText" TEXT,
    "answerNumeric" DOUBLE PRECISION,
    "answerBoolean" BOOLEAN,
    "answerUnit" TEXT,
    "answerOptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "evidenceS3Keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "evidenceNotes" TEXT,
    "status" "CsrdAnswerStatus" NOT NULL DEFAULT 'not_answered',
    "isFlagged" BOOLEAN NOT NULL DEFAULT false,
    "flagNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdQuestionnaireResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsrdRegulatoryDeadline" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('crd'::text),
    "organizationId" TEXT NOT NULL,
    "wave" "CsrdWave" NOT NULL,
    "firstReportingYear" INTEGER NOT NULL,
    "reportDueDate" TIMESTAMP(3) NOT NULL,
    "dmaDeadline" TIMESTAMP(3) NOT NULL,
    "dataCollectionStart" TIMESTAMP(3) NOT NULL,
    "assuranceLevel" "CsrdAssuranceLevel" NOT NULL DEFAULT 'limited',
    "assuranceDeadline" TIMESTAMP(3),
    "status" "CsrdDeadlineStatus" NOT NULL DEFAULT 'not_started',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdRegulatoryDeadline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_check_ins" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "osVersion" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firewallEnabled" BOOLEAN NOT NULL DEFAULT false,
    "diskEncryption" BOOLEAN NOT NULL DEFAULT false,
    "automaticUpdates" BOOLEAN NOT NULL DEFAULT false,
    "screenLock" BOOLEAN NOT NULL DEFAULT false,
    "installedApps" JSONB NOT NULL DEFAULT '[]',
    "organizationId" TEXT,
    "memberId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceLink" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('evl'::text),
    "evidenceSubmissionId" TEXT NOT NULL,
    "controlId" TEXT NOT NULL,
    "requirementMapId" TEXT,
    "note" TEXT,
    "linkedById" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceSubmission" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('es'::text),
    "formType" "EvidenceFormType" NOT NULL,
    "status" "EvidenceSubmissionStatus" NOT NULL DEFAULT 'pending',
    "data" JSONB NOT NULL,
    "category" "EvidenceCategory",
    "validUntil" TIMESTAMP(3),
    "reviewReason" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submittedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "EvidenceSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FindingTemplate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('fnd_t'::text),
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FindingTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finding" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('fnd'::text),
    "type" "FindingType" NOT NULL DEFAULT 'soc2',
    "status" "FindingStatus" NOT NULL DEFAULT 'open',
    "severity" "FindingSeverity" NOT NULL DEFAULT 'medium',
    "content" TEXT NOT NULL,
    "revisionNote" TEXT,
    "dueDate" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "taskId" TEXT,
    "evidenceSubmissionId" TEXT,
    "templateId" TEXT,
    "createdById" TEXT NOT NULL,
    "closedById" TEXT,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "Finding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FleetPolicyResult" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('fpr'::text),
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fleetPolicyId" INTEGER NOT NULL,
    "fleetPolicyName" TEXT NOT NULL,
    "fleetPolicyResponse" TEXT NOT NULL,
    "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FleetPolicyResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkEditorVideo" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frk_vi'::text),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "youtubeId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FrameworkEditorVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkEditorFramework" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frk'::text),
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "visible" BOOLEAN NOT NULL DEFAULT false,
    "regulatoryBody" TEXT,
    "effectiveDate" TIMESTAMP(3),
    "jurisdiction" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FrameworkEditorFramework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkEditorRequirement" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frk_rq'::text),
    "frameworkId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "identifier" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL,
    "module" TEXT,
    "enforcementDate" TIMESTAMP(3),
    "severity" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FrameworkEditorRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkEditorPolicyTemplate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frk_pt'::text),
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "frequency" "Frequency" NOT NULL,
    "department" "Departments" NOT NULL,
    "content" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FrameworkEditorPolicyTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkEditorTaskTemplate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frk_tt'::text),
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "frequency" "Frequency" NOT NULL,
    "department" "Departments" NOT NULL,
    "automationStatus" "TaskAutomationStatus" NOT NULL DEFAULT 'AUTOMATED',
    "requiresEvidence" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FrameworkEditorTaskTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkEditorControlTemplate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frk_ct'::text),
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "documentTypes" "EvidenceFormType"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FrameworkEditorControlTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FrameworkInstance" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('frm'::text),
    "organizationId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "frameworkId" TEXT NOT NULL,

    CONSTRAINT "FrameworkInstance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ICTIncident" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('inc'::text),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ICTIncidentStatus" NOT NULL DEFAULT 'open',
    "severity" "ICTIncidentSeverity" NOT NULL DEFAULT 'medium',
    "category" "ICTIncidentCategory" NOT NULL DEFAULT 'other',
    "affectedServices" TEXT,
    "affectedClientsEstimate" INTEGER,
    "geographicSpread" TEXT,
    "economicImpact" DECIMAL(65,30),
    "dataLossOccurred" BOOLEAN NOT NULL DEFAULT false,
    "detectedAt" TIMESTAMP(3),
    "classifiedAt" TIMESTAMP(3),
    "containedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "rootCause" TEXT,
    "containmentActions" TEXT,
    "resolutionNotes" TEXT,
    "lessonsLearned" TEXT,
    "bafinReportRequired" BOOLEAN NOT NULL DEFAULT false,
    "bafinReferenceNumber" TEXT,
    "bafinInitialReportAt" TIMESTAMP(3),
    "bafinIntermediateReportAt" TIMESTAMP(3),
    "bafinFinalReportAt" TIMESTAMP(3),
    "enisaReportRequired" BOOLEAN NOT NULL DEFAULT false,
    "enisaEarlyWarningAt" TIMESTAMP(3),
    "enisaIncidentNotificationAt" TIMESTAMP(3),
    "enisaFinalReportAt" TIMESTAMP(3),
    "csirtId" TEXT,
    "recoveryTimeObjective" INTEGER,
    "recoveryPointObjective" INTEGER,
    "actualRecoveryTime" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "reportedById" TEXT NOT NULL,
    "assigneeId" TEXT,
    "relatedVendorId" TEXT,
    "aiSystemId" TEXT,
    "relatedProductId" TEXT,

    CONSTRAINT "ICTIncident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationProvider" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('prv'::text),
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "manifestHash" TEXT,
    "capabilities" JSONB NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationConnection" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('icn'::text),
    "providerId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "status" "IntegrationConnectionStatus" NOT NULL DEFAULT 'pending',
    "authStrategy" TEXT NOT NULL,
    "activeCredentialVersionId" TEXT,
    "lastSyncAt" TIMESTAMP(3),
    "nextSyncAt" TIMESTAMP(3),
    "syncCadence" TEXT,
    "metadata" JSONB,
    "variables" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationCredentialVersion" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('icv'::text),
    "connectionId" TEXT NOT NULL,
    "encryptedPayload" JSONB NOT NULL,
    "version" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "rotatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationCredentialVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationRun" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('irn'::text),
    "connectionId" TEXT NOT NULL,
    "jobType" "IntegrationRunJobType" NOT NULL,
    "status" "IntegrationRunStatus" NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "findingsCount" INTEGER NOT NULL DEFAULT 0,
    "error" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationPlatformFinding" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ipf'::text),
    "runId" TEXT,
    "connectionId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "severity" "IntegrationFindingSeverity" NOT NULL DEFAULT 'info',
    "status" "IntegrationFindingStatus" NOT NULL DEFAULT 'open',
    "remediation" TEXT,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationPlatformFinding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationOAuthState" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ios'::text),
    "state" TEXT NOT NULL,
    "providerSlug" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeVerifier" TEXT,
    "redirectUrl" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationOAuthState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationOAuthApp" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ioa'::text),
    "providerSlug" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "encryptedClientId" JSONB NOT NULL,
    "encryptedClientSecret" JSONB NOT NULL,
    "customScopes" TEXT[],
    "customSettings" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationOAuthApp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationCheckRun" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('icr'::text),
    "connectionId" TEXT NOT NULL,
    "taskId" TEXT,
    "checkId" TEXT NOT NULL,
    "checkName" TEXT NOT NULL,
    "status" "IntegrationRunStatus" NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "totalChecked" INTEGER NOT NULL DEFAULT 0,
    "passedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "logs" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationCheckRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationCheckResult" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('icx'::text),
    "checkRunId" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "severity" "IntegrationFindingSeverity",
    "remediation" TEXT,
    "evidence" JSONB,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationCheckResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationPlatformCredential" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ipc'::text),
    "providerSlug" TEXT NOT NULL,
    "encryptedClientId" JSONB NOT NULL,
    "encryptedClientSecret" JSONB NOT NULL,
    "customScopes" TEXT[],
    "customSettings" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationPlatformCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Integration" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('int'::text),
    "name" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "userSettings" JSONB NOT NULL,
    "organizationId" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3),

    CONSTRAINT "Integration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationResult" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('itr'::text),
    "title" TEXT,
    "description" TEXT,
    "remediation" TEXT,
    "status" TEXT,
    "severity" TEXT,
    "resultDetails" JSONB,
    "completedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "integrationId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assignedUserId" TEXT,

    CONSTRAINT "IntegrationResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeBaseDocument" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('kbd'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "s3Key" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "processingStatus" "KnowledgeBaseDocumentProcessingStatus" NOT NULL DEFAULT 'pending',
    "processedAt" TIMESTAMP(3),
    "triggerRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "KnowledgeBaseDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'landing_page',
    "status" TEXT NOT NULL DEFAULT 'new',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Onboarding" (
    "organizationId" TEXT NOT NULL,
    "policies" BOOLEAN NOT NULL DEFAULT false,
    "employees" BOOLEAN NOT NULL DEFAULT false,
    "vendors" BOOLEAN NOT NULL DEFAULT false,
    "integrations" BOOLEAN NOT NULL DEFAULT false,
    "risk" BOOLEAN NOT NULL DEFAULT false,
    "team" BOOLEAN NOT NULL DEFAULT false,
    "tasks" BOOLEAN NOT NULL DEFAULT false,
    "callBooked" BOOLEAN NOT NULL DEFAULT false,
    "companyBookingDetails" JSONB,
    "companyDetails" JSONB,
    "triggerJobId" TEXT,
    "triggerJobCompleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Onboarding_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "OrganizationChart" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('oc'::text),
    "name" TEXT,
    "type" "OrgChartType" NOT NULL DEFAULT 'interactive',
    "nodes" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "edges" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "uploadedImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "OrganizationChart_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_billing" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('obil'::text),
    "organization_id" TEXT NOT NULL,
    "stripe_customer_id" TEXT NOT NULL,
    "stripe_subscription_id" TEXT,
    "card_collected" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_billing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_role" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rol'::text),
    "name" TEXT NOT NULL,
    "permissions" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('org'::text),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL DEFAULT generate_prefixed_cuid('slug'::text),
    "logo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" TEXT,
    "website" TEXT,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "hasAccess" BOOLEAN NOT NULL DEFAULT false,
    "hasPentestAccess" BOOLEAN NOT NULL DEFAULT false,
    "advancedModeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "evidenceApprovalEnabled" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "policyLanguage" TEXT NOT NULL DEFAULT 'en',
    "alsoGenerateEnglish" BOOLEAN NOT NULL DEFAULT false,
    "plan" "CustomerPlan" NOT NULL DEFAULT 'free',
    "monthlyPriceCents" INTEGER,
    "billingEmail" TEXT,
    "contractStart" TIMESTAMP(3),
    "contractEnd" TIMESTAMP(3),
    "adminNotes" TEXT,
    "trialEndsAt" TIMESTAMP(3),
    "referralCode" TEXT,
    "nis2Suggestion" JSONB,
    "nis2Confidence" DOUBLE PRECISION,
    "dpiaSuggestion" JSONB,
    "fleetDmLabelId" INTEGER,
    "isFleetSetupCompleted" BOOLEAN NOT NULL DEFAULT false,
    "employeeSyncProvider" TEXT,
    "deviceAgentStepEnabled" BOOLEAN NOT NULL DEFAULT true,
    "securityTrainingStepEnabled" BOOLEAN NOT NULL DEFAULT true,
    "whistleblowerReportEnabled" BOOLEAN NOT NULL DEFAULT true,
    "accessRequestFormEnabled" BOOLEAN NOT NULL DEFAULT true,
    "primaryColor" TEXT,
    "trustPortalFaqs" JSONB,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pentest_subscriptions" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('psub'::text),
    "organization_id" TEXT NOT NULL,
    "organization_billing_id" TEXT NOT NULL,
    "stripe_subscription_id" TEXT NOT NULL,
    "stripe_price_id" TEXT NOT NULL,
    "stripe_overage_price_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "included_runs_per_period" INTEGER NOT NULL DEFAULT 3,
    "current_period_start" TIMESTAMP(3) NOT NULL,
    "current_period_end" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pentest_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Policy" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('pol'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "deletedAt" TIMESTAMP(3),
    "status" "PolicyStatus" NOT NULL DEFAULT 'draft',
    "content" JSONB[],
    "frequency" "Frequency",
    "department" "Departments",
    "isRequiredToSign" BOOLEAN NOT NULL DEFAULT true,
    "signedBy" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewDate" TIMESTAMP(3),
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "displayFormat" "PolicyDisplayFormat" NOT NULL DEFAULT 'EDITOR',
    "pdfUrl" TEXT,
    "visibility" "PolicyVisibility" NOT NULL DEFAULT 'ALL',
    "visibleToDepartments" "Departments"[] DEFAULT ARRAY[]::"Departments"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastArchivedAt" TIMESTAMP(3),
    "lastPublishedAt" TIMESTAMP(3),
    "organizationId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "approverId" TEXT,
    "policyTemplateId" TEXT,
    "currentVersion" INTEGER NOT NULL DEFAULT 0,
    "draftContent" JSONB[] DEFAULT ARRAY[]::JSONB[],

    CONSTRAINT "Policy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PolicyVersion" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('pv'::text),
    "policyId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB[],
    "changelog" TEXT,
    "publishedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PolicyVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('prd'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "version" TEXT,
    "craClass" "CraProductClass" NOT NULL DEFAULT 'default_class',
    "status" "ProductStatus" NOT NULL DEFAULT 'draft',
    "supportPeriodYears" INTEGER NOT NULL DEFAULT 5,
    "craSuggestion" JSONB,
    "conformityStatus" "ProductConformityStatus" NOT NULL DEFAULT 'not_started',
    "ceMarkingApplied" BOOLEAN NOT NULL DEFAULT false,
    "complianceChecklist" JSONB NOT NULL DEFAULT '[]',
    "securityContactEmail" TEXT,
    "securityContactUrl" TEXT,
    "releaseDate" TIMESTAMP(3),
    "endOfSupportDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sbom" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sbom'::text),
    "format" "SbomFormat" NOT NULL DEFAULT 'cyclonedx',
    "formatVersion" TEXT,
    "generatedBy" TEXT,
    "componentCount" INTEGER NOT NULL DEFAULT 0,
    "s3Key" TEXT,
    "rawData" JSONB,
    "generatedAt" TIMESTAMP(3),
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "Sbom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVulnerability" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('pvl'::text),
    "cveId" TEXT,
    "osvId" TEXT,
    "packageName" TEXT,
    "packageVersion" TEXT,
    "title" TEXT,
    "description" TEXT,
    "severity" "VulnSeverity" NOT NULL DEFAULT 'unknown',
    "cvssScore" DOUBLE PRECISION,
    "cvssVector" TEXT,
    "status" "VulnStatus" NOT NULL DEFAULT 'open',
    "vexStatus" "VexStatus",
    "reportedToEnisa" BOOLEAN NOT NULL DEFAULT false,
    "enisaReportedAt" TIMESTAMP(3),
    "enisaReferenceNumber" TEXT,
    "enisaStatus" "EnisaNotificationStatus" NOT NULL DEFAULT 'not_required',
    "enisaEarlyWarningAt" TIMESTAMP(3),
    "enisaNotificationAt" TIMESTAMP(3),
    "enisaFinalReportAt" TIMESTAMP(3),
    "fixedInVersion" TEXT,
    "patchAvailable" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "discoveredAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "ProductVulnerability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityUpdate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sup'::text),
    "version" TEXT NOT NULL,
    "releaseDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "cveIds" TEXT[],
    "isEmergency" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "SecurityUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Questionnaire" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('qst'::text),
    "filename" TEXT NOT NULL,
    "s3Key" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "status" "QuestionnaireStatus" NOT NULL DEFAULT 'parsing',
    "parsedAt" TIMESTAMP(3),
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "answeredQuestions" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'internal',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "Questionnaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestionnaireQuestionAnswer" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('qqa'::text),
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "status" "QuestionnaireAnswerStatus" NOT NULL DEFAULT 'untouched',
    "questionIndex" INTEGER NOT NULL,
    "sources" JSONB,
    "generatedAt" TIMESTAMP(3),
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "questionnaireId" TEXT NOT NULL,

    CONSTRAINT "QuestionnaireQuestionAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementMap" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('req'::text),
    "requirementId" TEXT NOT NULL,
    "controlId" TEXT NOT NULL,
    "frameworkInstanceId" TEXT NOT NULL,

    CONSTRAINT "RequirementMap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Risk" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rsk'::text),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "RiskCategory" NOT NULL,
    "department" "Departments",
    "status" "RiskStatus" NOT NULL DEFAULT 'open',
    "likelihood" "Likelihood" NOT NULL DEFAULT 'very_unlikely',
    "impact" "Impact" NOT NULL DEFAULT 'insignificant',
    "residualLikelihood" "Likelihood" NOT NULL DEFAULT 'very_unlikely',
    "residualImpact" "Impact" NOT NULL DEFAULT 'insignificant',
    "treatmentStrategyDescription" TEXT,
    "treatmentStrategy" "RiskTreatmentType" NOT NULL DEFAULT 'accept',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "aiSystemId" TEXT,

    CONSTRAINT "Risk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_notification_setting" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rns'::text),
    "organization_id" TEXT NOT NULL,
    "role_name" TEXT NOT NULL,
    "policy" BOOLEAN NOT NULL DEFAULT true,
    "task_reminders" BOOLEAN NOT NULL DEFAULT true,
    "task_assignments" BOOLEAN NOT NULL DEFAULT true,
    "task_mentions" BOOLEAN NOT NULL DEFAULT true,
    "weekly_task_digest" BOOLEAN NOT NULL DEFAULT true,
    "findings" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_notification_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "secrets" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sec'::text),
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "last_used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "secrets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_penetration_test_runs" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ptr'::text),
    "organization_id" TEXT NOT NULL,
    "provider_run_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "security_penetration_test_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityQuestionnaireManualAnswer" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sqma'::text),
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sourceQuestionnaireId" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "SecurityQuestionnaireManualAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('apk'::text),
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "keyPrefix" TEXT,
    "salt" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aud'::text),
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "memberId" TEXT,
    "data" JSONB NOT NULL,
    "description" TEXT,
    "entityId" TEXT,
    "entityType" "AuditLogEntityType",

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GlobalVendors" (
    "website" TEXT NOT NULL,
    "company_name" TEXT,
    "legal_name" TEXT,
    "company_description" TEXT,
    "company_hq_address" TEXT,
    "privacy_policy_url" TEXT,
    "terms_of_service_url" TEXT,
    "service_level_agreement_url" TEXT,
    "security_page_url" TEXT,
    "trust_page_url" TEXT,
    "security_certifications" TEXT[],
    "subprocessors" TEXT[],
    "type_of_company" TEXT,
    "riskAssessmentData" JSONB,
    "riskAssessmentVersion" TEXT,
    "riskAssessmentUpdatedAt" TIMESTAMP(3),
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GlobalVendors_pkey" PRIMARY KEY ("website")
);

-- CreateTable
CREATE TABLE "SOAFrameworkConfiguration" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('soa_cfg'::text),
    "frameworkId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "columns" JSONB NOT NULL,
    "questions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SOAFrameworkConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SOADocument" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('soa_doc'::text),
    "frameworkId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "configurationId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "status" "SOADocumentStatus" NOT NULL DEFAULT 'draft',
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "answeredQuestions" INTEGER NOT NULL DEFAULT 0,
    "preparedBy" TEXT NOT NULL DEFAULT 'Matproof',
    "approverId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SOADocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SOAAnswer" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('soa_ans'::text),
    "documentId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "answer" TEXT,
    "status" "SOAAnswerStatus" NOT NULL DEFAULT 'untouched',
    "sources" JSONB,
    "generatedAt" TIMESTAMP(3),
    "answerVersion" INTEGER NOT NULL DEFAULT 1,
    "isLatestAnswer" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SOAAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskItem" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tski'::text),
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "TaskItemStatus" NOT NULL DEFAULT 'todo',
    "priority" "TaskItemPriority" NOT NULL DEFAULT 'medium',
    "entityId" TEXT NOT NULL,
    "entityType" "TaskItemEntityType" NOT NULL,
    "assigneeId" TEXT,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tsk'::text),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "status" "TaskStatus" NOT NULL DEFAULT 'todo',
    "automationStatus" "TaskAutomationStatus" NOT NULL DEFAULT 'AUTOMATED',
    "requiresEvidence" BOOLEAN NOT NULL DEFAULT false,
    "frequency" "TaskFrequency",
    "department" "Departments" DEFAULT 'none',
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastCompletedAt" TIMESTAMP(3),
    "reviewDate" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "previousStatus" "TaskStatus",
    "approverId" TEXT,
    "assigneeId" TEXT,
    "organizationId" TEXT NOT NULL,
    "taskTemplateId" TEXT,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Trust" (
    "organizationId" TEXT NOT NULL,
    "friendlyUrl" TEXT,
    "domain" TEXT,
    "domainVerified" BOOLEAN NOT NULL DEFAULT false,
    "isVercelDomain" BOOLEAN NOT NULL DEFAULT false,
    "vercelVerification" TEXT,
    "status" "TrustStatus" NOT NULL DEFAULT 'draft',
    "contactEmail" TEXT,
    "allowedDomains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "email" TEXT,
    "privacyPolicy" TEXT,
    "soc2" BOOLEAN NOT NULL DEFAULT false,
    "soc2type1" BOOLEAN NOT NULL DEFAULT false,
    "soc2type2" BOOLEAN NOT NULL DEFAULT false,
    "iso27001" BOOLEAN NOT NULL DEFAULT false,
    "iso42001" BOOLEAN NOT NULL DEFAULT false,
    "nen7510" BOOLEAN NOT NULL DEFAULT false,
    "gdpr" BOOLEAN NOT NULL DEFAULT false,
    "hipaa" BOOLEAN NOT NULL DEFAULT false,
    "pci_dss" BOOLEAN NOT NULL DEFAULT false,
    "iso9001" BOOLEAN NOT NULL DEFAULT false,
    "dora" BOOLEAN NOT NULL DEFAULT false,
    "nis2" BOOLEAN NOT NULL DEFAULT false,
    "nistcsf" BOOLEAN NOT NULL DEFAULT false,
    "euaiact" BOOLEAN NOT NULL DEFAULT false,
    "cra" BOOLEAN NOT NULL DEFAULT false,
    "bafinmarisk" BOOLEAN NOT NULL DEFAULT false,
    "csrd" BOOLEAN NOT NULL DEFAULT false,
    "soc2_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "soc2type1_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "soc2type2_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "iso27001_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "iso42001_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "nen7510_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "gdpr_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "hipaa_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "pci_dss_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "iso9001_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "dora_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "nis2_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "nistcsf_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "euaiact_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "cra_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "bafinmarisk_status" "FrameworkStatus" NOT NULL DEFAULT 'started',
    "csrd_status" "FrameworkStatus" NOT NULL DEFAULT 'started',

    CONSTRAINT "Trust_pkey" PRIMARY KEY ("status","organizationId")
);

-- CreateTable
CREATE TABLE "TrustResource" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tcr'::text),
    "organizationId" TEXT NOT NULL,
    "framework" "TrustFramework" NOT NULL,
    "s3Key" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustAccessRequest" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tar'::text),
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "company" TEXT,
    "jobTitle" TEXT,
    "purpose" TEXT,
    "requestedDurationDays" INTEGER,
    "status" "TrustAccessRequestStatus" NOT NULL DEFAULT 'under_review',
    "reviewerMemberId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "decisionReason" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustAccessRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustAccessGrant" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tag'::text),
    "accessRequestId" TEXT NOT NULL,
    "subjectEmail" TEXT NOT NULL,
    "status" "TrustAccessGrantStatus" NOT NULL DEFAULT 'active',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "accessToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "issuedByMemberId" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokedByMemberId" TEXT,
    "revokeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustAccessGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustNDAAgreement" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tna'::text),
    "organizationId" TEXT NOT NULL,
    "accessRequestId" TEXT NOT NULL,
    "grantId" TEXT,
    "signerName" TEXT,
    "signerEmail" TEXT,
    "status" "TrustNDAStatus" NOT NULL DEFAULT 'pending',
    "signToken" TEXT NOT NULL,
    "signTokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "pdfTemplateKey" TEXT,
    "pdfSignedKey" TEXT,
    "signedAt" TIMESTAMP(3),
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustNDAAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustDocument" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tdoc'::text),
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "s3Key" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrustDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('vnd'::text),
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "VendorCategory" NOT NULL DEFAULT 'other',
    "status" "VendorStatus" NOT NULL DEFAULT 'not_assessed',
    "inherentProbability" "Likelihood" NOT NULL DEFAULT 'very_unlikely',
    "inherentImpact" "Impact" NOT NULL DEFAULT 'insignificant',
    "residualProbability" "Likelihood" NOT NULL DEFAULT 'very_unlikely',
    "residualImpact" "Impact" NOT NULL DEFAULT 'insignificant',
    "website" TEXT,
    "criticality" "VendorCriticality" NOT NULL DEFAULT 'standard',
    "contractStartDate" TIMESTAMP(3),
    "contractEndDate" TIMESTAMP(3),
    "servicesProvided" TEXT,
    "dataProcessingCountry" TEXT,
    "hasSubOutsourcing" BOOLEAN NOT NULL DEFAULT false,
    "subOutsourcingDetails" TEXT,
    "exitStrategyStatus" "ExitStrategyStatus" NOT NULL DEFAULT 'not_started',
    "hasAuditRights" BOOLEAN NOT NULL DEFAULT false,
    "providerCountry" TEXT,
    "leiCode" TEXT,
    "isSubProcessor" BOOLEAN NOT NULL DEFAULT false,
    "doraCriticalitySuggestion" JSONB,
    "doraClassificationConfidence" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assigneeId" TEXT,

    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorContact" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('vct'::text),
    "vendorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ControlToTask" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ControlToTask_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ControlToPolicy" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ControlToPolicy_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_FrameworkEditorControlTemplateToFrameworkEditorPolicyTemplate" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorPolicyT_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_FrameworkEditorControlTemplateToFrameworkEditorRequirement" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorRequire_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_FrameworkEditorControlTemplateToFrameworkEditorTaskTemplate" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorTaskTem_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_RiskToTask" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_RiskToTask_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_TaskToVendor" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_TaskToVendor_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "AiAgentCredential_organizationId_idx" ON "AiAgentCredential"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "AiAgentCredential_organizationId_integrationId_key" ON "AiAgentCredential"("organizationId", "integrationId");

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

-- CreateIndex
CREATE INDEX "Attachment_entityId_entityType_idx" ON "Attachment"("entityId", "entityType");

-- CreateIndex
CREATE INDEX "AuditProgram_organizationId_idx" ON "AuditProgram"("organizationId");

-- CreateIndex
CREATE INDEX "AuditProgram_organizationId_year_idx" ON "AuditProgram"("organizationId", "year");

-- CreateIndex
CREATE INDEX "AuditPlan_auditProgramId_idx" ON "AuditPlan"("auditProgramId");

-- CreateIndex
CREATE INDEX "AuditPlan_organizationId_idx" ON "AuditPlan"("organizationId");

-- CreateIndex
CREATE INDEX "AuditorAssignment_auditPlanId_idx" ON "AuditorAssignment"("auditPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditorAssignment_auditPlanId_memberId_role_key" ON "AuditorAssignment"("auditPlanId", "memberId", "role");

-- CreateIndex
CREATE INDEX "AuditPlanFinding_auditPlanId_idx" ON "AuditPlanFinding"("auditPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditPlanFinding_auditPlanId_findingId_key" ON "AuditPlanFinding"("auditPlanId", "findingId");

-- CreateIndex
CREATE INDEX "Workpaper_auditPlanId_idx" ON "Workpaper"("auditPlanId");

-- CreateIndex
CREATE INDEX "AuditReport_organizationId_idx" ON "AuditReport"("organizationId");

-- CreateIndex
CREATE INDEX "AuditReport_organizationId_status_idx" ON "AuditReport"("organizationId", "status");

-- CreateIndex
CREATE INDEX "ReportFinding_auditReportId_idx" ON "ReportFinding"("auditReportId");

-- CreateIndex
CREATE UNIQUE INDEX "ReportFinding_auditReportId_findingId_key" ON "ReportFinding"("auditReportId", "findingId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "EmployeeTrainingVideoCompletion_memberId_idx" ON "EmployeeTrainingVideoCompletion"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeTrainingVideoCompletion_memberId_videoId_key" ON "EmployeeTrainingVideoCompletion"("memberId", "videoId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "EvidenceAutomationRun_evidenceAutomationId_idx" ON "EvidenceAutomationRun"("evidenceAutomationId");

-- CreateIndex
CREATE INDEX "EvidenceAutomationRun_status_idx" ON "EvidenceAutomationRun"("status");

-- CreateIndex
CREATE INDEX "EvidenceAutomationRun_createdAt_idx" ON "EvidenceAutomationRun"("createdAt");

-- CreateIndex
CREATE INDEX "EvidenceAutomationRun_version_idx" ON "EvidenceAutomationRun"("version");

-- CreateIndex
CREATE INDEX "EvidenceAutomationVersion_evidenceAutomationId_idx" ON "EvidenceAutomationVersion"("evidenceAutomationId");

-- CreateIndex
CREATE INDEX "EvidenceAutomationVersion_createdAt_idx" ON "EvidenceAutomationVersion"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceAutomationVersion_evidenceAutomationId_version_key" ON "EvidenceAutomationVersion"("evidenceAutomationId", "version");

-- CreateIndex
CREATE INDEX "EvidenceAutomation_taskId_idx" ON "EvidenceAutomation"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "BrowserbaseContext_organizationId_key" ON "BrowserbaseContext"("organizationId");

-- CreateIndex
CREATE INDEX "BrowserbaseContext_organizationId_idx" ON "BrowserbaseContext"("organizationId");

-- CreateIndex
CREATE INDEX "BrowserAutomation_taskId_idx" ON "BrowserAutomation"("taskId");

-- CreateIndex
CREATE INDEX "BrowserAutomationRun_automationId_idx" ON "BrowserAutomationRun"("automationId");

-- CreateIndex
CREATE INDEX "BrowserAutomationRun_status_idx" ON "BrowserAutomationRun"("status");

-- CreateIndex
CREATE INDEX "BrowserAutomationRun_createdAt_idx" ON "BrowserAutomationRun"("createdAt");

-- CreateIndex
CREATE INDEX "Comment_entityId_idx" ON "Comment"("entityId");

-- CreateIndex
CREATE INDEX "Context_organizationId_idx" ON "Context"("organizationId");

-- CreateIndex
CREATE INDEX "Context_question_idx" ON "Context"("question");

-- CreateIndex
CREATE INDEX "Context_answer_idx" ON "Context"("answer");

-- CreateIndex
CREATE INDEX "Context_tags_idx" ON "Context"("tags");

-- CreateIndex
CREATE INDEX "ControlDocumentType_controlId_idx" ON "ControlDocumentType"("controlId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlDocumentType_controlId_formType_key" ON "ControlDocumentType"("controlId", "formType");

-- CreateIndex
CREATE INDEX "Control_organizationId_idx" ON "Control"("organizationId");

-- CreateIndex
CREATE INDEX "CorrectiveAction_findingId_idx" ON "CorrectiveAction"("findingId");

-- CreateIndex
CREATE INDEX "CorrectiveAction_organizationId_status_idx" ON "CorrectiveAction"("organizationId", "status");

-- CreateIndex
CREATE INDEX "CAPEvidenceLink_correctiveActionId_idx" ON "CAPEvidenceLink"("correctiveActionId");

-- CreateIndex
CREATE UNIQUE INDEX "CAPEvidenceLink_correctiveActionId_entityType_entityId_key" ON "CAPEvidenceLink"("correctiveActionId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "CsrdDisclosure_organizationId_idx" ON "CsrdDisclosure"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdDisclosure_esrsStandard_idx" ON "CsrdDisclosure"("esrsStandard");

-- CreateIndex
CREATE INDEX "CsrdDisclosure_status_idx" ON "CsrdDisclosure"("status");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdDisclosure_organizationId_esrsStandard_disclosureRef_re_key" ON "CsrdDisclosure"("organizationId", "esrsStandard", "disclosureRef", "reportingYear");

-- CreateIndex
CREATE INDEX "CsrdGovernance_organizationId_idx" ON "CsrdGovernance"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdGovernance_organizationId_reportingYear_key" ON "CsrdGovernance"("organizationId", "reportingYear");

-- CreateIndex
CREATE INDEX "CsrdOwnGhg_organizationId_idx" ON "CsrdOwnGhg"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdOwnGhg_organizationId_reportingYear_key" ON "CsrdOwnGhg"("organizationId", "reportingYear");

-- CreateIndex
CREATE INDEX "CsrdOwnScope3_organizationId_idx" ON "CsrdOwnScope3"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdOwnScope3_reportingYear_idx" ON "CsrdOwnScope3"("reportingYear");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdOwnScope3_organizationId_reportingYear_category_key" ON "CsrdOwnScope3"("organizationId", "reportingYear", "category");

-- CreateIndex
CREATE INDEX "CsrdAssuranceEngagement_organizationId_idx" ON "CsrdAssuranceEngagement"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdAssuranceEngagement_organizationId_reportingYear_key" ON "CsrdAssuranceEngagement"("organizationId", "reportingYear");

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
CREATE UNIQUE INDEX "CsrdVendorQuestionnaire_supplierAccessToken_key" ON "CsrdVendorQuestionnaire"("supplierAccessToken");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_vendorEsgProfileId_idx" ON "CsrdVendorQuestionnaire"("vendorEsgProfileId");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_organizationId_idx" ON "CsrdVendorQuestionnaire"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_status_idx" ON "CsrdVendorQuestionnaire"("status");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_questionnaireType_idx" ON "CsrdVendorQuestionnaire"("questionnaireType");

-- CreateIndex
CREATE INDEX "CsrdVendorQuestionnaire_supplierAccessToken_idx" ON "CsrdVendorQuestionnaire"("supplierAccessToken");

-- CreateIndex
CREATE INDEX "CsrdQuestionnaireResponse_questionnaireId_idx" ON "CsrdQuestionnaireResponse"("questionnaireId");

-- CreateIndex
CREATE INDEX "CsrdQuestionnaireResponse_questionKey_idx" ON "CsrdQuestionnaireResponse"("questionKey");

-- CreateIndex
CREATE INDEX "CsrdQuestionnaireResponse_esrsRef_idx" ON "CsrdQuestionnaireResponse"("esrsRef");

-- CreateIndex
CREATE INDEX "CsrdRegulatoryDeadline_organizationId_idx" ON "CsrdRegulatoryDeadline"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdRegulatoryDeadline_wave_idx" ON "CsrdRegulatoryDeadline"("wave");

-- CreateIndex
CREATE UNIQUE INDEX "CsrdRegulatoryDeadline_organizationId_key" ON "CsrdRegulatoryDeadline"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "device_check_ins_deviceId_key" ON "device_check_ins"("deviceId");

-- CreateIndex
CREATE INDEX "device_check_ins_organizationId_idx" ON "device_check_ins"("organizationId");

-- CreateIndex
CREATE INDEX "device_check_ins_memberId_idx" ON "device_check_ins"("memberId");

-- CreateIndex
CREATE INDEX "device_check_ins_lastSeenAt_idx" ON "device_check_ins"("lastSeenAt");

-- CreateIndex
CREATE INDEX "EvidenceLink_controlId_idx" ON "EvidenceLink"("controlId");

-- CreateIndex
CREATE INDEX "EvidenceLink_requirementMapId_idx" ON "EvidenceLink"("requirementMapId");

-- CreateIndex
CREATE INDEX "EvidenceLink_organizationId_idx" ON "EvidenceLink"("organizationId");

-- CreateIndex
-- Prod uses a different 63-char truncation of this auto-generated index name
-- than `prisma migrate diff` emits. Match prod exactly to avoid drift warnings
-- on `prisma migrate dev`.
CREATE UNIQUE INDEX "EvidenceLink_evidenceSubmissionId_controlId_requirementMapId_ke" ON "EvidenceLink"("evidenceSubmissionId", "controlId", "requirementMapId");

-- CreateIndex
CREATE INDEX "EvidenceSubmission_organizationId_idx" ON "EvidenceSubmission"("organizationId");

-- CreateIndex
CREATE INDEX "EvidenceSubmission_organizationId_formType_idx" ON "EvidenceSubmission"("organizationId", "formType");

-- CreateIndex
CREATE INDEX "EvidenceSubmission_submittedById_idx" ON "EvidenceSubmission"("submittedById");

-- CreateIndex
CREATE INDEX "Finding_taskId_idx" ON "Finding"("taskId");

-- CreateIndex
CREATE INDEX "Finding_organizationId_status_idx" ON "Finding"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Finding_organizationId_severity_idx" ON "Finding"("organizationId", "severity");

-- CreateIndex
CREATE INDEX "FleetPolicyResult_userId_idx" ON "FleetPolicyResult"("userId");

-- CreateIndex
CREATE INDEX "FleetPolicyResult_organizationId_idx" ON "FleetPolicyResult"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "FrameworkInstance_organizationId_frameworkId_key" ON "FrameworkInstance"("organizationId", "frameworkId");

-- CreateIndex
CREATE INDEX "ICTIncident_organizationId_status_idx" ON "ICTIncident"("organizationId", "status");

-- CreateIndex
CREATE INDEX "ICTIncident_severity_idx" ON "ICTIncident"("severity");

-- CreateIndex
CREATE INDEX "ICTIncident_detectedAt_idx" ON "ICTIncident"("detectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationProvider_slug_key" ON "IntegrationProvider"("slug");

-- CreateIndex
CREATE INDEX "IntegrationProvider_slug_idx" ON "IntegrationProvider"("slug");

-- CreateIndex
CREATE INDEX "IntegrationProvider_category_idx" ON "IntegrationProvider"("category");

-- CreateIndex
CREATE INDEX "IntegrationConnection_organizationId_idx" ON "IntegrationConnection"("organizationId");

-- CreateIndex
CREATE INDEX "IntegrationConnection_providerId_idx" ON "IntegrationConnection"("providerId");

-- CreateIndex
CREATE INDEX "IntegrationConnection_providerId_organizationId_idx" ON "IntegrationConnection"("providerId", "organizationId");

-- CreateIndex
CREATE INDEX "IntegrationConnection_status_idx" ON "IntegrationConnection"("status");

-- CreateIndex
CREATE INDEX "IntegrationCredentialVersion_connectionId_idx" ON "IntegrationCredentialVersion"("connectionId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationCredentialVersion_connectionId_version_key" ON "IntegrationCredentialVersion"("connectionId", "version");

-- CreateIndex
CREATE INDEX "IntegrationRun_connectionId_idx" ON "IntegrationRun"("connectionId");

-- CreateIndex
CREATE INDEX "IntegrationRun_status_idx" ON "IntegrationRun"("status");

-- CreateIndex
CREATE INDEX "IntegrationRun_createdAt_idx" ON "IntegrationRun"("createdAt");

-- CreateIndex
CREATE INDEX "IntegrationPlatformFinding_connectionId_idx" ON "IntegrationPlatformFinding"("connectionId");

-- CreateIndex
CREATE INDEX "IntegrationPlatformFinding_runId_idx" ON "IntegrationPlatformFinding"("runId");

-- CreateIndex
CREATE INDEX "IntegrationPlatformFinding_resourceType_resourceId_idx" ON "IntegrationPlatformFinding"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "IntegrationPlatformFinding_severity_idx" ON "IntegrationPlatformFinding"("severity");

-- CreateIndex
CREATE INDEX "IntegrationPlatformFinding_status_idx" ON "IntegrationPlatformFinding"("status");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOAuthState_state_key" ON "IntegrationOAuthState"("state");

-- CreateIndex
CREATE INDEX "IntegrationOAuthState_state_idx" ON "IntegrationOAuthState"("state");

-- CreateIndex
CREATE INDEX "IntegrationOAuthState_expiresAt_idx" ON "IntegrationOAuthState"("expiresAt");

-- CreateIndex
CREATE INDEX "IntegrationOAuthApp_organizationId_idx" ON "IntegrationOAuthApp"("organizationId");

-- CreateIndex
CREATE INDEX "IntegrationOAuthApp_providerSlug_idx" ON "IntegrationOAuthApp"("providerSlug");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOAuthApp_providerSlug_organizationId_key" ON "IntegrationOAuthApp"("providerSlug", "organizationId");

-- CreateIndex
CREATE INDEX "IntegrationCheckRun_connectionId_idx" ON "IntegrationCheckRun"("connectionId");

-- CreateIndex
CREATE INDEX "IntegrationCheckRun_taskId_idx" ON "IntegrationCheckRun"("taskId");

-- CreateIndex
CREATE INDEX "IntegrationCheckRun_checkId_idx" ON "IntegrationCheckRun"("checkId");

-- CreateIndex
CREATE INDEX "IntegrationCheckRun_status_idx" ON "IntegrationCheckRun"("status");

-- CreateIndex
CREATE INDEX "IntegrationCheckRun_createdAt_idx" ON "IntegrationCheckRun"("createdAt");

-- CreateIndex
CREATE INDEX "IntegrationCheckResult_checkRunId_idx" ON "IntegrationCheckResult"("checkRunId");

-- CreateIndex
CREATE INDEX "IntegrationCheckResult_passed_idx" ON "IntegrationCheckResult"("passed");

-- CreateIndex
CREATE INDEX "IntegrationCheckResult_resourceType_resourceId_idx" ON "IntegrationCheckResult"("resourceType", "resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationPlatformCredential_providerSlug_key" ON "IntegrationPlatformCredential"("providerSlug");

-- CreateIndex
CREATE INDEX "IntegrationPlatformCredential_providerSlug_idx" ON "IntegrationPlatformCredential"("providerSlug");

-- CreateIndex
CREATE INDEX "Integration_organizationId_idx" ON "Integration"("organizationId");

-- CreateIndex
CREATE INDEX "IntegrationResult_integrationId_idx" ON "IntegrationResult"("integrationId");

-- CreateIndex
CREATE INDEX "KnowledgeBaseDocument_organizationId_idx" ON "KnowledgeBaseDocument"("organizationId");

-- CreateIndex
CREATE INDEX "KnowledgeBaseDocument_organizationId_processingStatus_idx" ON "KnowledgeBaseDocument"("organizationId", "processingStatus");

-- CreateIndex
CREATE INDEX "KnowledgeBaseDocument_s3Key_idx" ON "KnowledgeBaseDocument"("s3Key");

-- CreateIndex
CREATE INDEX "KnowledgeBaseDocument_triggerRunId_idx" ON "KnowledgeBaseDocument"("triggerRunId");

-- CreateIndex
CREATE INDEX "Lead_email_idx" ON "Lead"("email");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- CreateIndex
CREATE INDEX "Onboarding_organizationId_idx" ON "Onboarding"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationChart_organizationId_key" ON "OrganizationChart"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "organization_billing_organization_id_key" ON "organization_billing"("organization_id");

-- CreateIndex
CREATE INDEX "organization_billing_organization_id_idx" ON "organization_billing"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_role_organizationId_name_key" ON "organization_role"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "Organization_slug_idx" ON "Organization"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "pentest_subscriptions_organization_id_key" ON "pentest_subscriptions"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "pentest_subscriptions_organization_billing_id_key" ON "pentest_subscriptions"("organization_billing_id");

-- CreateIndex
CREATE INDEX "pentest_subscriptions_organization_id_idx" ON "pentest_subscriptions"("organization_id");

-- CreateIndex
CREATE INDEX "Policy_organizationId_idx" ON "Policy"("organizationId");

-- CreateIndex
CREATE INDEX "PolicyVersion_policyId_idx" ON "PolicyVersion"("policyId");

-- CreateIndex
CREATE UNIQUE INDEX "PolicyVersion_policyId_version_key" ON "PolicyVersion"("policyId", "version");

-- CreateIndex
CREATE INDEX "Product_organizationId_idx" ON "Product"("organizationId");

-- CreateIndex
CREATE INDEX "Product_craClass_idx" ON "Product"("craClass");

-- CreateIndex
CREATE INDEX "Product_status_idx" ON "Product"("status");

-- CreateIndex
CREATE INDEX "Sbom_productId_idx" ON "Sbom"("productId");

-- CreateIndex
CREATE INDEX "Sbom_organizationId_idx" ON "Sbom"("organizationId");

-- CreateIndex
CREATE INDEX "ProductVulnerability_productId_idx" ON "ProductVulnerability"("productId");

-- CreateIndex
CREATE INDEX "ProductVulnerability_organizationId_idx" ON "ProductVulnerability"("organizationId");

-- CreateIndex
CREATE INDEX "ProductVulnerability_severity_idx" ON "ProductVulnerability"("severity");

-- CreateIndex
CREATE INDEX "ProductVulnerability_status_idx" ON "ProductVulnerability"("status");

-- CreateIndex
CREATE INDEX "SecurityUpdate_productId_idx" ON "SecurityUpdate"("productId");

-- CreateIndex
CREATE INDEX "SecurityUpdate_organizationId_idx" ON "SecurityUpdate"("organizationId");

-- CreateIndex
CREATE INDEX "Questionnaire_organizationId_idx" ON "Questionnaire"("organizationId");

-- CreateIndex
CREATE INDEX "Questionnaire_organizationId_createdAt_idx" ON "Questionnaire"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "Questionnaire_status_idx" ON "Questionnaire"("status");

-- CreateIndex
CREATE INDEX "Questionnaire_source_idx" ON "Questionnaire"("source");

-- CreateIndex
CREATE INDEX "QuestionnaireQuestionAnswer_questionnaireId_idx" ON "QuestionnaireQuestionAnswer"("questionnaireId");

-- CreateIndex
CREATE INDEX "QuestionnaireQuestionAnswer_questionnaireId_questionIndex_idx" ON "QuestionnaireQuestionAnswer"("questionnaireId", "questionIndex");

-- CreateIndex
CREATE INDEX "QuestionnaireQuestionAnswer_status_idx" ON "QuestionnaireQuestionAnswer"("status");

-- CreateIndex
CREATE INDEX "RequirementMap_requirementId_frameworkInstanceId_idx" ON "RequirementMap"("requirementId", "frameworkInstanceId");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementMap_controlId_frameworkInstanceId_requirementId_key" ON "RequirementMap"("controlId", "frameworkInstanceId", "requirementId");

-- CreateIndex
CREATE INDEX "Risk_organizationId_idx" ON "Risk"("organizationId");

-- CreateIndex
CREATE INDEX "Risk_category_idx" ON "Risk"("category");

-- CreateIndex
CREATE INDEX "Risk_status_idx" ON "Risk"("status");

-- CreateIndex
CREATE INDEX "role_notification_setting_organization_id_idx" ON "role_notification_setting"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_notification_setting_organization_id_role_name_key" ON "role_notification_setting"("organization_id", "role_name");

-- CreateIndex
CREATE UNIQUE INDEX "secrets_organization_id_name_key" ON "secrets"("organization_id", "name");

-- CreateIndex
CREATE INDEX "security_penetration_test_runs_organization_id_idx" ON "security_penetration_test_runs"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "security_penetration_test_runs_provider_run_id_key" ON "security_penetration_test_runs"("provider_run_id");

-- CreateIndex
CREATE INDEX "SecurityQuestionnaireManualAnswer_organizationId_idx" ON "SecurityQuestionnaireManualAnswer"("organizationId");

-- CreateIndex
CREATE INDEX "SecurityQuestionnaireManualAnswer_organizationId_question_idx" ON "SecurityQuestionnaireManualAnswer"("organizationId", "question");

-- CreateIndex
CREATE INDEX "SecurityQuestionnaireManualAnswer_tags_idx" ON "SecurityQuestionnaireManualAnswer"("tags");

-- CreateIndex
CREATE INDEX "SecurityQuestionnaireManualAnswer_createdAt_idx" ON "SecurityQuestionnaireManualAnswer"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SecurityQuestionnaireManualAnswer_organizationId_question_key" ON "SecurityQuestionnaireManualAnswer"("organizationId", "question");

-- CreateIndex
CREATE UNIQUE INDEX "ApiKey_key_key" ON "ApiKey"("key");

-- CreateIndex
CREATE INDEX "ApiKey_organizationId_idx" ON "ApiKey"("organizationId");

-- CreateIndex
CREATE INDEX "ApiKey_key_idx" ON "ApiKey"("key");

-- CreateIndex
CREATE INDEX "ApiKey_keyPrefix_idx" ON "ApiKey"("keyPrefix");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_organizationId_idx" ON "AuditLog"("organizationId");

-- CreateIndex
CREATE INDEX "AuditLog_memberId_idx" ON "AuditLog"("memberId");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_idx" ON "AuditLog"("entityType");

-- CreateIndex
CREATE UNIQUE INDEX "GlobalVendors_website_key" ON "GlobalVendors"("website");

-- CreateIndex
CREATE INDEX "GlobalVendors_website_idx" ON "GlobalVendors"("website");

-- CreateIndex
CREATE INDEX "SOAFrameworkConfiguration_frameworkId_idx" ON "SOAFrameworkConfiguration"("frameworkId");

-- CreateIndex
CREATE INDEX "SOAFrameworkConfiguration_frameworkId_version_idx" ON "SOAFrameworkConfiguration"("frameworkId", "version");

-- CreateIndex
CREATE INDEX "SOAFrameworkConfiguration_frameworkId_isLatest_idx" ON "SOAFrameworkConfiguration"("frameworkId", "isLatest");

-- CreateIndex
CREATE UNIQUE INDEX "SOAFrameworkConfiguration_frameworkId_version_key" ON "SOAFrameworkConfiguration"("frameworkId", "version");

-- CreateIndex
CREATE INDEX "SOADocument_frameworkId_organizationId_idx" ON "SOADocument"("frameworkId", "organizationId");

-- CreateIndex
CREATE INDEX "SOADocument_frameworkId_organizationId_version_idx" ON "SOADocument"("frameworkId", "organizationId", "version");

-- CreateIndex
CREATE INDEX "SOADocument_frameworkId_organizationId_isLatest_idx" ON "SOADocument"("frameworkId", "organizationId", "isLatest");

-- CreateIndex
CREATE INDEX "SOADocument_configurationId_idx" ON "SOADocument"("configurationId");

-- CreateIndex
CREATE INDEX "SOADocument_status_idx" ON "SOADocument"("status");

-- CreateIndex
CREATE UNIQUE INDEX "SOADocument_frameworkId_organizationId_version_key" ON "SOADocument"("frameworkId", "organizationId", "version");

-- CreateIndex
CREATE INDEX "SOAAnswer_documentId_idx" ON "SOAAnswer"("documentId");

-- CreateIndex
CREATE INDEX "SOAAnswer_documentId_questionId_idx" ON "SOAAnswer"("documentId", "questionId");

-- CreateIndex
CREATE INDEX "SOAAnswer_documentId_questionId_isLatestAnswer_idx" ON "SOAAnswer"("documentId", "questionId", "isLatestAnswer");

-- CreateIndex
CREATE INDEX "SOAAnswer_status_idx" ON "SOAAnswer"("status");

-- CreateIndex
CREATE UNIQUE INDEX "SOAAnswer_documentId_questionId_answerVersion_key" ON "SOAAnswer"("documentId", "questionId", "answerVersion");

-- CreateIndex
CREATE INDEX "TaskItem_entityId_entityType_idx" ON "TaskItem"("entityId", "entityType");

-- CreateIndex
CREATE INDEX "TaskItem_organizationId_idx" ON "TaskItem"("organizationId");

-- CreateIndex
CREATE INDEX "TaskItem_assigneeId_idx" ON "TaskItem"("assigneeId");

-- CreateIndex
CREATE INDEX "TaskItem_status_idx" ON "TaskItem"("status");

-- CreateIndex
CREATE INDEX "TaskItem_priority_idx" ON "TaskItem"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "Trust_friendlyUrl_key" ON "Trust"("friendlyUrl");

-- CreateIndex
CREATE INDEX "Trust_organizationId_idx" ON "Trust"("organizationId");

-- CreateIndex
CREATE INDEX "Trust_friendlyUrl_idx" ON "Trust"("friendlyUrl");

-- CreateIndex
CREATE UNIQUE INDEX "Trust_organizationId_key" ON "Trust"("organizationId");

-- CreateIndex
CREATE INDEX "TrustResource_organizationId_idx" ON "TrustResource"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "TrustResource_organizationId_framework_key" ON "TrustResource"("organizationId", "framework");

-- CreateIndex
CREATE INDEX "TrustAccessRequest_organizationId_idx" ON "TrustAccessRequest"("organizationId");

-- CreateIndex
CREATE INDEX "TrustAccessRequest_email_idx" ON "TrustAccessRequest"("email");

-- CreateIndex
CREATE INDEX "TrustAccessRequest_status_idx" ON "TrustAccessRequest"("status");

-- CreateIndex
CREATE INDEX "TrustAccessRequest_organizationId_status_idx" ON "TrustAccessRequest"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "TrustAccessGrant_accessRequestId_key" ON "TrustAccessGrant"("accessRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "TrustAccessGrant_accessToken_key" ON "TrustAccessGrant"("accessToken");

-- CreateIndex
CREATE INDEX "TrustAccessGrant_accessRequestId_idx" ON "TrustAccessGrant"("accessRequestId");

-- CreateIndex
CREATE INDEX "TrustAccessGrant_subjectEmail_idx" ON "TrustAccessGrant"("subjectEmail");

-- CreateIndex
CREATE INDEX "TrustAccessGrant_status_idx" ON "TrustAccessGrant"("status");

-- CreateIndex
CREATE INDEX "TrustAccessGrant_expiresAt_idx" ON "TrustAccessGrant"("expiresAt");

-- CreateIndex
CREATE INDEX "TrustAccessGrant_status_expiresAt_idx" ON "TrustAccessGrant"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "TrustAccessGrant_accessToken_idx" ON "TrustAccessGrant"("accessToken");

-- CreateIndex
CREATE UNIQUE INDEX "TrustNDAAgreement_grantId_key" ON "TrustNDAAgreement"("grantId");

-- CreateIndex
CREATE UNIQUE INDEX "TrustNDAAgreement_signToken_key" ON "TrustNDAAgreement"("signToken");

-- CreateIndex
CREATE INDEX "TrustNDAAgreement_organizationId_idx" ON "TrustNDAAgreement"("organizationId");

-- CreateIndex
CREATE INDEX "TrustNDAAgreement_accessRequestId_idx" ON "TrustNDAAgreement"("accessRequestId");

-- CreateIndex
CREATE INDEX "TrustNDAAgreement_signToken_idx" ON "TrustNDAAgreement"("signToken");

-- CreateIndex
CREATE INDEX "TrustNDAAgreement_status_idx" ON "TrustNDAAgreement"("status");

-- CreateIndex
CREATE INDEX "TrustDocument_organizationId_idx" ON "TrustDocument"("organizationId");

-- CreateIndex
CREATE INDEX "TrustDocument_organizationId_isActive_idx" ON "TrustDocument"("organizationId", "isActive");

-- CreateIndex
CREATE INDEX "Vendor_organizationId_idx" ON "Vendor"("organizationId");

-- CreateIndex
CREATE INDEX "Vendor_assigneeId_idx" ON "Vendor"("assigneeId");

-- CreateIndex
CREATE INDEX "Vendor_category_idx" ON "Vendor"("category");

-- CreateIndex
CREATE INDEX "VendorContact_vendorId_idx" ON "VendorContact"("vendorId");

-- CreateIndex
CREATE INDEX "_ControlToTask_B_index" ON "_ControlToTask"("B");

-- CreateIndex
CREATE INDEX "_ControlToPolicy_B_index" ON "_ControlToPolicy"("B");

-- CreateIndex
CREATE INDEX "_FrameworkEditorControlTemplateToFrameworkEditorPolicyT_B_index" ON "_FrameworkEditorControlTemplateToFrameworkEditorPolicyTemplate"("B");

-- CreateIndex
CREATE INDEX "_FrameworkEditorControlTemplateToFrameworkEditorRequire_B_index" ON "_FrameworkEditorControlTemplateToFrameworkEditorRequirement"("B");

-- CreateIndex
CREATE INDEX "_FrameworkEditorControlTemplateToFrameworkEditorTaskTem_B_index" ON "_FrameworkEditorControlTemplateToFrameworkEditorTaskTemplate"("B");

-- CreateIndex
CREATE INDEX "_RiskToTask_B_index" ON "_RiskToTask"("B");

-- CreateIndex
CREATE INDEX "_TaskToVendor_B_index" ON "_TaskToVendor"("B");

-- AddForeignKey
ALTER TABLE "AiAgentCredential" ADD CONSTRAINT "AiAgentCredential_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiSystem" ADD CONSTRAINT "AiSystem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConformityAssessment" ADD CONSTRAINT "AiConformityAssessment_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConformityAssessment" ADD CONSTRAINT "AiConformityAssessment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditProgram" ADD CONSTRAINT "AuditProgram_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditProgram" ADD CONSTRAINT "AuditProgram_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditProgram" ADD CONSTRAINT "AuditProgram_leadAuditorId_fkey" FOREIGN KEY ("leadAuditorId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditProgram" ADD CONSTRAINT "AuditProgram_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlan" ADD CONSTRAINT "AuditPlan_auditProgramId_fkey" FOREIGN KEY ("auditProgramId") REFERENCES "AuditProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlan" ADD CONSTRAINT "AuditPlan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlan" ADD CONSTRAINT "AuditPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditorAssignment" ADD CONSTRAINT "AuditorAssignment_auditPlanId_fkey" FOREIGN KEY ("auditPlanId") REFERENCES "AuditPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditorAssignment" ADD CONSTRAINT "AuditorAssignment_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlanFinding" ADD CONSTRAINT "AuditPlanFinding_auditPlanId_fkey" FOREIGN KEY ("auditPlanId") REFERENCES "AuditPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlanFinding" ADD CONSTRAINT "AuditPlanFinding_findingId_fkey" FOREIGN KEY ("findingId") REFERENCES "Finding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workpaper" ADD CONSTRAINT "Workpaper_auditPlanId_fkey" FOREIGN KEY ("auditPlanId") REFERENCES "AuditPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workpaper" ADD CONSTRAINT "Workpaper_preparedById_fkey" FOREIGN KEY ("preparedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workpaper" ADD CONSTRAINT "Workpaper_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditReport" ADD CONSTRAINT "AuditReport_auditPlanId_fkey" FOREIGN KEY ("auditPlanId") REFERENCES "AuditPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditReport" ADD CONSTRAINT "AuditReport_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditReport" ADD CONSTRAINT "AuditReport_preparedById_fkey" FOREIGN KEY ("preparedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditReport" ADD CONSTRAINT "AuditReport_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportFinding" ADD CONSTRAINT "ReportFinding_auditReportId_fkey" FOREIGN KEY ("auditReportId") REFERENCES "AuditReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportFinding" ADD CONSTRAINT "ReportFinding_findingId_fkey" FOREIGN KEY ("findingId") REFERENCES "Finding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTrainingVideoCompletion" ADD CONSTRAINT "EmployeeTrainingVideoCompletion_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAutomationRun" ADD CONSTRAINT "EvidenceAutomationRun_evidenceAutomationId_fkey" FOREIGN KEY ("evidenceAutomationId") REFERENCES "EvidenceAutomation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAutomationRun" ADD CONSTRAINT "EvidenceAutomationRun_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAutomationVersion" ADD CONSTRAINT "EvidenceAutomationVersion_evidenceAutomationId_fkey" FOREIGN KEY ("evidenceAutomationId") REFERENCES "EvidenceAutomation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceAutomation" ADD CONSTRAINT "EvidenceAutomation_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrowserbaseContext" ADD CONSTRAINT "BrowserbaseContext_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrowserAutomation" ADD CONSTRAINT "BrowserAutomation_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrowserAutomationRun" ADD CONSTRAINT "BrowserAutomationRun_automationId_fkey" FOREIGN KEY ("automationId") REFERENCES "BrowserAutomation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Context" ADD CONSTRAINT "Context_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlDocumentType" ADD CONSTRAINT "ControlDocumentType_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Control" ADD CONSTRAINT "Control_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Control" ADD CONSTRAINT "Control_controlTemplateId_fkey" FOREIGN KEY ("controlTemplateId") REFERENCES "FrameworkEditorControlTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrectiveAction" ADD CONSTRAINT "CorrectiveAction_findingId_fkey" FOREIGN KEY ("findingId") REFERENCES "Finding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrectiveAction" ADD CONSTRAINT "CorrectiveAction_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrectiveAction" ADD CONSTRAINT "CorrectiveAction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrectiveAction" ADD CONSTRAINT "CorrectiveAction_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrectiveAction" ADD CONSTRAINT "CorrectiveAction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CAPEvidenceLink" ADD CONSTRAINT "CAPEvidenceLink_correctiveActionId_fkey" FOREIGN KEY ("correctiveActionId") REFERENCES "CorrectiveAction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdDisclosure" ADD CONSTRAINT "CsrdDisclosure_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdGovernance" ADD CONSTRAINT "CsrdGovernance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdOwnGhg" ADD CONSTRAINT "CsrdOwnGhg_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdOwnScope3" ADD CONSTRAINT "CsrdOwnScope3_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsrdAssuranceEngagement" ADD CONSTRAINT "CsrdAssuranceEngagement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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

-- AddForeignKey
ALTER TABLE "CsrdRegulatoryDeadline" ADD CONSTRAINT "CsrdRegulatoryDeadline_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_check_ins" ADD CONSTRAINT "device_check_ins_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_check_ins" ADD CONSTRAINT "device_check_ins_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_evidenceSubmissionId_fkey" FOREIGN KEY ("evidenceSubmissionId") REFERENCES "EvidenceSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_requirementMapId_fkey" FOREIGN KEY ("requirementMapId") REFERENCES "RequirementMap"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_linkedById_fkey" FOREIGN KEY ("linkedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_evidenceSubmissionId_fkey" FOREIGN KEY ("evidenceSubmissionId") REFERENCES "EvidenceSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "FindingTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FleetPolicyResult" ADD CONSTRAINT "FleetPolicyResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FleetPolicyResult" ADD CONSTRAINT "FleetPolicyResult_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FrameworkEditorRequirement" ADD CONSTRAINT "FrameworkEditorRequirement_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FrameworkInstance" ADD CONSTRAINT "FrameworkInstance_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FrameworkInstance" ADD CONSTRAINT "FrameworkInstance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_relatedVendorId_fkey" FOREIGN KEY ("relatedVendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_relatedProductId_fkey" FOREIGN KEY ("relatedProductId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationConnection" ADD CONSTRAINT "IntegrationConnection_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "IntegrationProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationConnection" ADD CONSTRAINT "IntegrationConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationCredentialVersion" ADD CONSTRAINT "IntegrationCredentialVersion_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationRun" ADD CONSTRAINT "IntegrationRun_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationPlatformFinding" ADD CONSTRAINT "IntegrationPlatformFinding_runId_fkey" FOREIGN KEY ("runId") REFERENCES "IntegrationRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationPlatformFinding" ADD CONSTRAINT "IntegrationPlatformFinding_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationOAuthApp" ADD CONSTRAINT "IntegrationOAuthApp_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationCheckRun" ADD CONSTRAINT "IntegrationCheckRun_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationCheckRun" ADD CONSTRAINT "IntegrationCheckRun_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationCheckResult" ADD CONSTRAINT "IntegrationCheckResult_checkRunId_fkey" FOREIGN KEY ("checkRunId") REFERENCES "IntegrationCheckRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Integration" ADD CONSTRAINT "Integration_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationResult" ADD CONSTRAINT "IntegrationResult_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationResult" ADD CONSTRAINT "IntegrationResult_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "Integration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeBaseDocument" ADD CONSTRAINT "KnowledgeBaseDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Onboarding" ADD CONSTRAINT "Onboarding_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationChart" ADD CONSTRAINT "OrganizationChart_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_billing" ADD CONSTRAINT "organization_billing_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_role" ADD CONSTRAINT "organization_role_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pentest_subscriptions" ADD CONSTRAINT "pentest_subscriptions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pentest_subscriptions" ADD CONSTRAINT "pentest_subscriptions_organization_billing_id_fkey" FOREIGN KEY ("organization_billing_id") REFERENCES "organization_billing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Policy" ADD CONSTRAINT "Policy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Policy" ADD CONSTRAINT "Policy_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Policy" ADD CONSTRAINT "Policy_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Policy" ADD CONSTRAINT "Policy_policyTemplateId_fkey" FOREIGN KEY ("policyTemplateId") REFERENCES "FrameworkEditorPolicyTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PolicyVersion" ADD CONSTRAINT "PolicyVersion_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "Policy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PolicyVersion" ADD CONSTRAINT "PolicyVersion_publishedBy_fkey" FOREIGN KEY ("publishedBy") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sbom" ADD CONSTRAINT "Sbom_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sbom" ADD CONSTRAINT "Sbom_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVulnerability" ADD CONSTRAINT "ProductVulnerability_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVulnerability" ADD CONSTRAINT "ProductVulnerability_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityUpdate" ADD CONSTRAINT "SecurityUpdate_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityUpdate" ADD CONSTRAINT "SecurityUpdate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Questionnaire" ADD CONSTRAINT "Questionnaire_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionnaireQuestionAnswer" ADD CONSTRAINT "QuestionnaireQuestionAnswer_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "Questionnaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementMap" ADD CONSTRAINT "RequirementMap_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "FrameworkEditorRequirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementMap" ADD CONSTRAINT "RequirementMap_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementMap" ADD CONSTRAINT "RequirementMap_frameworkInstanceId_fkey" FOREIGN KEY ("frameworkInstanceId") REFERENCES "FrameworkInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_notification_setting" ADD CONSTRAINT "role_notification_setting_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "secrets" ADD CONSTRAINT "secrets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_penetration_test_runs" ADD CONSTRAINT "security_penetration_test_runs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityQuestionnaireManualAnswer" ADD CONSTRAINT "SecurityQuestionnaireManualAnswer_sourceQuestionnaireId_fkey" FOREIGN KEY ("sourceQuestionnaireId") REFERENCES "Questionnaire"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityQuestionnaireManualAnswer" ADD CONSTRAINT "SecurityQuestionnaireManualAnswer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SOAFrameworkConfiguration" ADD CONSTRAINT "SOAFrameworkConfiguration_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SOADocument" ADD CONSTRAINT "SOADocument_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SOADocument" ADD CONSTRAINT "SOADocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SOADocument" ADD CONSTRAINT "SOADocument_configurationId_fkey" FOREIGN KEY ("configurationId") REFERENCES "SOAFrameworkConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SOADocument" ADD CONSTRAINT "SOADocument_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SOAAnswer" ADD CONSTRAINT "SOAAnswer_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "SOADocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskItem" ADD CONSTRAINT "TaskItem_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskItem" ADD CONSTRAINT "TaskItem_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskItem" ADD CONSTRAINT "TaskItem_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskItem" ADD CONSTRAINT "TaskItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_taskTemplateId_fkey" FOREIGN KEY ("taskTemplateId") REFERENCES "FrameworkEditorTaskTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trust" ADD CONSTRAINT "Trust_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustResource" ADD CONSTRAINT "TrustResource_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustAccessRequest" ADD CONSTRAINT "TrustAccessRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustAccessRequest" ADD CONSTRAINT "TrustAccessRequest_reviewerMemberId_fkey" FOREIGN KEY ("reviewerMemberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustAccessGrant" ADD CONSTRAINT "TrustAccessGrant_accessRequestId_fkey" FOREIGN KEY ("accessRequestId") REFERENCES "TrustAccessRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustAccessGrant" ADD CONSTRAINT "TrustAccessGrant_issuedByMemberId_fkey" FOREIGN KEY ("issuedByMemberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustAccessGrant" ADD CONSTRAINT "TrustAccessGrant_revokedByMemberId_fkey" FOREIGN KEY ("revokedByMemberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustNDAAgreement" ADD CONSTRAINT "TrustNDAAgreement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustNDAAgreement" ADD CONSTRAINT "TrustNDAAgreement_accessRequestId_fkey" FOREIGN KEY ("accessRequestId") REFERENCES "TrustAccessRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustNDAAgreement" ADD CONSTRAINT "TrustNDAAgreement_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "TrustAccessGrant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrustDocument" ADD CONSTRAINT "TrustDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorContact" ADD CONSTRAINT "VendorContact_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ControlToTask" ADD CONSTRAINT "_ControlToTask_A_fkey" FOREIGN KEY ("A") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ControlToTask" ADD CONSTRAINT "_ControlToTask_B_fkey" FOREIGN KEY ("B") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ControlToPolicy" ADD CONSTRAINT "_ControlToPolicy_A_fkey" FOREIGN KEY ("A") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ControlToPolicy" ADD CONSTRAINT "_ControlToPolicy_B_fkey" FOREIGN KEY ("B") REFERENCES "Policy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FrameworkEditorControlTemplateToFrameworkEditorPolicyTemplate" ADD CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorPolicyTe_A_fkey" FOREIGN KEY ("A") REFERENCES "FrameworkEditorControlTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FrameworkEditorControlTemplateToFrameworkEditorPolicyTemplate" ADD CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorPolicyTe_B_fkey" FOREIGN KEY ("B") REFERENCES "FrameworkEditorPolicyTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FrameworkEditorControlTemplateToFrameworkEditorRequirement" ADD CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorRequirem_A_fkey" FOREIGN KEY ("A") REFERENCES "FrameworkEditorControlTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FrameworkEditorControlTemplateToFrameworkEditorRequirement" ADD CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorRequirem_B_fkey" FOREIGN KEY ("B") REFERENCES "FrameworkEditorRequirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FrameworkEditorControlTemplateToFrameworkEditorTaskTemplate" ADD CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorTaskTemp_A_fkey" FOREIGN KEY ("A") REFERENCES "FrameworkEditorControlTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FrameworkEditorControlTemplateToFrameworkEditorTaskTemplate" ADD CONSTRAINT "_FrameworkEditorControlTemplateToFrameworkEditorTaskTemp_B_fkey" FOREIGN KEY ("B") REFERENCES "FrameworkEditorTaskTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RiskToTask" ADD CONSTRAINT "_RiskToTask_A_fkey" FOREIGN KEY ("A") REFERENCES "Risk"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RiskToTask" ADD CONSTRAINT "_RiskToTask_B_fkey" FOREIGN KEY ("B") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TaskToVendor" ADD CONSTRAINT "_TaskToVendor_A_fkey" FOREIGN KEY ("A") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_TaskToVendor" ADD CONSTRAINT "_TaskToVendor_B_fkey" FOREIGN KEY ("B") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

