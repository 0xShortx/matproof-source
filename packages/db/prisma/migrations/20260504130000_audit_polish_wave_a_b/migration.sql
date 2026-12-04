-- Wave A + B: audit-platform polish
--
-- Wave A — small wins:
--   • Expand AuditReportType to cover all live frameworks
--     (was: soc2/iso27001/dora/custom; now: + iso42001, iso9001, nis2,
--     gdpr, hipaa, pci_dss, bafin_marisk, nen_7510)
--   • New FindingClass enum (ISO 27001 / SOC 2 audit-finding taxonomy:
--     major_nonconformity / minor_nonconformity / observation /
--     opportunity_for_improvement / not_applicable). Optional column on
--     Finding — distinct from the technical FindingSeverity.
--   • New AuditType enum (Stage 1 / Stage 2 / surveillance / recert /
--     internal / readiness / custom). Optional column on AuditPlan.
--
-- Wave B — two-way comments on audit entities:
--   • Extend CommentEntityType with audit_finding, audit_workpaper,
--     audit_plan. Reuses the existing polymorphic Comment model.
--   • Add Comment.isInternal boolean (default false) — auditor-only
--     notes during a formal audit.
--   • Add composite index (entityType, entityId) for thread lookups.
--
-- All changes are purely additive; no data migration needed.

-- =====================================================================
-- AuditReportType: add framework values
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'iso42001';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'iso9001';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'nis2';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'gdpr';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'hipaa';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'pci_dss';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'bafin_marisk';
ALTER TYPE "AuditReportType" ADD VALUE IF NOT EXISTS 'nen_7510';

-- =====================================================================
-- FindingClass: new enum + optional column on Finding
CREATE TYPE "FindingClass" AS ENUM (
    'major_nonconformity',
    'minor_nonconformity',
    'observation',
    'opportunity_for_improvement',
    'not_applicable'
);

ALTER TABLE "Finding" ADD COLUMN "findingClass" "FindingClass";

-- =====================================================================
-- AuditType: new enum + optional column on AuditPlan
CREATE TYPE "AuditType" AS ENUM (
    'stage_1_documentation',
    'stage_2_certification',
    'surveillance_year_1',
    'surveillance_year_2',
    'recertification',
    'internal',
    'readiness',
    'custom'
);

ALTER TABLE "AuditPlan" ADD COLUMN "auditType" "AuditType";

-- =====================================================================
-- CommentEntityType: add audit entity values
ALTER TYPE "CommentEntityType" ADD VALUE IF NOT EXISTS 'audit_finding';
ALTER TYPE "CommentEntityType" ADD VALUE IF NOT EXISTS 'audit_workpaper';
ALTER TYPE "CommentEntityType" ADD VALUE IF NOT EXISTS 'audit_plan';

-- =====================================================================
-- Comment: isInternal flag + composite index for thread queries
ALTER TABLE "Comment" ADD COLUMN "isInternal" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Comment_entityType_entityId_idx" ON "Comment"("entityType", "entityId");
