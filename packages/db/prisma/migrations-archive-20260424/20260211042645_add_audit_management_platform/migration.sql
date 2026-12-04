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
CREATE TYPE "CorrectiveActionStatus" AS ENUM ('draft', 'open', 'in_progress', 'pending_verification', 'verified', 'closed');

-- CreateEnum
CREATE TYPE "CorrectiveActionPriority" AS ENUM ('urgent', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "CAPEvidenceLinkEntityType" AS ENUM ('task', 'attachment', 'automation_run', 'integration_check');

-- CreateEnum
CREATE TYPE "FindingSeverity" AS ENUM ('critical', 'high', 'medium', 'low', 'informational');

-- AlterEnum
ALTER TYPE "AttachmentEntityType" ADD VALUE 'corrective_action';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditLogEntityType" ADD VALUE 'corrective_action';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'audit_program';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'audit_plan';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'audit_report';

-- AlterEnum
ALTER TYPE "CommentEntityType" ADD VALUE 'corrective_action';

-- AlterTable
ALTER TABLE "Finding" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "closedById" TEXT,
ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "severity" "FindingSeverity" NOT NULL DEFAULT 'medium';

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
CREATE INDEX "CorrectiveAction_findingId_idx" ON "CorrectiveAction"("findingId");

-- CreateIndex
CREATE INDEX "CorrectiveAction_organizationId_status_idx" ON "CorrectiveAction"("organizationId", "status");

-- CreateIndex
CREATE INDEX "CAPEvidenceLink_correctiveActionId_idx" ON "CAPEvidenceLink"("correctiveActionId");

-- CreateIndex
CREATE UNIQUE INDEX "CAPEvidenceLink_correctiveActionId_entityType_entityId_key" ON "CAPEvidenceLink"("correctiveActionId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "Finding_organizationId_severity_idx" ON "Finding"("organizationId", "severity");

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
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
