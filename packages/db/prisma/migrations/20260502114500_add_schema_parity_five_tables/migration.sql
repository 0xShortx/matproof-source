-- Schema parity refresh from trycomp upstream (2026-05-02).
-- Adds five new tables: FrameworkVersion, IntegrationSyncLog, RemediationAction,
-- RemediationBatch, and the Timeline cluster (TimelineTemplate, TimelinePhaseTemplate,
-- TimelineInstance, TimelinePhase).
--
-- RoleNotificationSetting is the sixth schema in the upstream parity set, but
-- matproof already shipped its own variant under role-notification-setting.prisma —
-- skipped to avoid clobbering existing data.
--
-- All additions are purely additive: no existing columns or tables modified
-- except for narrow optional FK columns added to FrameworkInstance to support
-- pinning to a specific FrameworkVersion.

-- =====================================================================
-- Enums
-- =====================================================================

CREATE TYPE "IntegrationSyncLogStatus" AS ENUM ('pending', 'running', 'success', 'failed');

CREATE TYPE "TimelineStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED');

CREATE TYPE "TimelinePhaseStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');

CREATE TYPE "PhaseCompletionType" AS ENUM ('AUTO_TASKS', 'AUTO_POLICIES', 'AUTO_PEOPLE', 'AUTO_FINDINGS', 'AUTO_UPLOAD', 'MANUAL');

-- =====================================================================
-- FrameworkVersion: published, immutable snapshots of a framework's templates.
-- Lets matproof evolve frameworks (DORA RTS, NIS2 transposition, AI Act
-- delegated acts) without overwriting customer customisations.
-- =====================================================================

CREATE TABLE "FrameworkVersion" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('fvr'::text),
    "frameworkId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT,
    "releaseNotes" TEXT,
    "manifest" JSONB NOT NULL,

    CONSTRAINT "FrameworkVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FrameworkVersion_frameworkId_version_key" ON "FrameworkVersion"("frameworkId", "version");
CREATE INDEX "FrameworkVersion_frameworkId_publishedAt_idx" ON "FrameworkVersion"("frameworkId", "publishedAt");

ALTER TABLE "FrameworkVersion" ADD CONSTRAINT "FrameworkVersion_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FrameworkVersion" ADD CONSTRAINT "FrameworkVersion_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Pin existing framework instances to an optional version (null = follow latest).
ALTER TABLE "FrameworkInstance" ADD COLUMN "currentVersionId" TEXT;
ALTER TABLE "FrameworkInstance" ADD CONSTRAINT "FrameworkInstance_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "FrameworkVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =====================================================================
-- IntegrationSyncLog: generic audit trail for integration sync ops
-- (employee sync, role discovery, role mapping save, etc.).
-- =====================================================================

CREATE TABLE "IntegrationSyncLog" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('isl'::text),
    "connectionId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "status" "IntegrationSyncLogStatus" NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "result" JSONB,
    "error" TEXT,
    "triggeredBy" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrationSyncLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "IntegrationSyncLog_connectionId_idx" ON "IntegrationSyncLog"("connectionId");
CREATE INDEX "IntegrationSyncLog_organizationId_idx" ON "IntegrationSyncLog"("organizationId");
CREATE INDEX "IntegrationSyncLog_provider_idx" ON "IntegrationSyncLog"("provider");
CREATE INDEX "IntegrationSyncLog_createdAt_idx" ON "IntegrationSyncLog"("createdAt");

ALTER TABLE "IntegrationSyncLog" ADD CONSTRAINT "IntegrationSyncLog_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IntegrationSyncLog" ADD CONSTRAINT "IntegrationSyncLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =====================================================================
-- RemediationAction + RemediationBatch: auto-fix flows for finding remediation.
-- =====================================================================

CREATE TABLE "RemediationAction" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rma'::text),
    "checkResultId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "initiatedById" TEXT NOT NULL,
    "remediationKey" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "previousState" JSONB NOT NULL,
    "appliedState" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "riskLevel" TEXT,
    "acknowledgmentText" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "executedAt" TIMESTAMP(3),
    "rolledBackAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RemediationAction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RemediationAction_connectionId_idx" ON "RemediationAction"("connectionId");
CREATE INDEX "RemediationAction_organizationId_idx" ON "RemediationAction"("organizationId");
CREATE INDEX "RemediationAction_checkResultId_idx" ON "RemediationAction"("checkResultId");

ALTER TABLE "RemediationAction" ADD CONSTRAINT "RemediationAction_checkResultId_fkey" FOREIGN KEY ("checkResultId") REFERENCES "IntegrationCheckResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RemediationAction" ADD CONSTRAINT "RemediationAction_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RemediationBatch" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rmb'::text),
    "connectionId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "initiatedById" TEXT NOT NULL,
    "triggerRunId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "findings" JSONB NOT NULL DEFAULT '[]',
    "fixed" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RemediationBatch_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RemediationBatch_connectionId_idx" ON "RemediationBatch"("connectionId");
CREATE INDEX "RemediationBatch_organizationId_idx" ON "RemediationBatch"("organizationId");
CREATE INDEX "RemediationBatch_status_idx" ON "RemediationBatch"("status");

ALTER TABLE "RemediationBatch" ADD CONSTRAINT "RemediationBatch_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =====================================================================
-- Timeline cluster: TimelineTemplate / PhaseTemplate / Instance / Phase
-- Audit/compliance lifecycle phases against frameworks.
-- =====================================================================

CREATE TABLE "TimelineTemplate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tml'::text),
    "frameworkId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trackKey" TEXT NOT NULL DEFAULT 'primary',
    "cycleNumber" INTEGER NOT NULL,
    "templateKey" TEXT,
    "nextTemplateKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimelineTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TimelineTemplate_frameworkId_trackKey_cycleNumber_key" ON "TimelineTemplate"("frameworkId", "trackKey", "cycleNumber");
CREATE UNIQUE INDEX "TimelineTemplate_frameworkId_templateKey_key" ON "TimelineTemplate"("frameworkId", "templateKey");

ALTER TABLE "TimelineTemplate" ADD CONSTRAINT "TimelineTemplate_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "FrameworkEditorFramework"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "TimelinePhaseTemplate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tpt'::text),
    "templateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "groupLabel" TEXT,
    "orderIndex" INTEGER NOT NULL,
    "defaultDurationWeeks" INTEGER NOT NULL,
    "completionType" "PhaseCompletionType" NOT NULL DEFAULT 'MANUAL',
    "locksTimelineOnComplete" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimelinePhaseTemplate_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "TimelinePhaseTemplate" ADD CONSTRAINT "TimelinePhaseTemplate_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TimelineTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TimelineInstance" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tli'::text),
    "organizationId" TEXT NOT NULL,
    "frameworkInstanceId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "trackKey" TEXT NOT NULL DEFAULT 'primary',
    "cycleNumber" INTEGER NOT NULL,
    "status" "TimelineStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "lockedAt" TIMESTAMP(3),
    "lockedById" TEXT,
    "unlockedAt" TIMESTAMP(3),
    "unlockedById" TEXT,
    "unlockReason" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimelineInstance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TimelineInstance_frameworkInstanceId_trackKey_cycleNumber_key" ON "TimelineInstance"("frameworkInstanceId", "trackKey", "cycleNumber");

ALTER TABLE "TimelineInstance" ADD CONSTRAINT "TimelineInstance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimelineInstance" ADD CONSTRAINT "TimelineInstance_frameworkInstanceId_fkey" FOREIGN KEY ("frameworkInstanceId") REFERENCES "FrameworkInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimelineInstance" ADD CONSTRAINT "TimelineInstance_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TimelineTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TimelineInstance" ADD CONSTRAINT "TimelineInstance_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TimelineInstance" ADD CONSTRAINT "TimelineInstance_unlockedById_fkey" FOREIGN KEY ("unlockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "TimelinePhase" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('tlp'::text),
    "instanceId" TEXT NOT NULL,
    "phaseTemplateId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "groupLabel" TEXT,
    "orderIndex" INTEGER NOT NULL,
    "status" "TimelinePhaseStatus" NOT NULL DEFAULT 'PENDING',
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "durationWeeks" INTEGER NOT NULL,
    "completionType" "PhaseCompletionType" NOT NULL DEFAULT 'MANUAL',
    "locksTimelineOnComplete" BOOLEAN NOT NULL DEFAULT false,
    "regressedAt" TIMESTAMP(3),
    "datesPinned" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "completedById" TEXT,
    "readyForReview" BOOLEAN NOT NULL DEFAULT false,
    "readyForReviewAt" TIMESTAMP(3),
    "documentUrl" TEXT,
    "documentName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimelinePhase_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "TimelinePhase" ADD CONSTRAINT "TimelinePhase_instanceId_fkey" FOREIGN KEY ("instanceId") REFERENCES "TimelineInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimelinePhase" ADD CONSTRAINT "TimelinePhase_phaseTemplateId_fkey" FOREIGN KEY ("phaseTemplateId") REFERENCES "TimelinePhaseTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TimelinePhase" ADD CONSTRAINT "TimelinePhase_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
