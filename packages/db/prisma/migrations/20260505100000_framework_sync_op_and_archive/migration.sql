-- Framework versioning, second wave (2026-05-05).
-- The May 2 schema-parity migration already shipped FrameworkVersion +
-- FrameworkInstance.currentVersionId. This migration adds:
--
--   1. FrameworkSyncOperation (new table) + FrameworkSyncOperationKind enum.
--   2. archivedAt columns on Control, Policy, Task, RequirementMap (sync-
--      driven archive — distinct from any user-initiated archive).
--   3. Tightens FrameworkInstance.currentVersionId FK from SET NULL to
--      RESTRICT, matching upstream. Safe today: no existing rows pin to a
--      version, so RESTRICT can't fail on existing data.
--
-- All additions are purely additive at the application layer. No service or
-- frontend code reads these columns yet — that lands in PR-B / PR-C.

-- =====================================================================
-- 1. FrameworkSyncOperation
-- =====================================================================

CREATE TYPE "FrameworkSyncOperationKind" AS ENUM ('SYNC', 'ROLLBACK');

CREATE TABLE "FrameworkSyncOperation" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('fso'::text),
    "frameworkInstanceId" TEXT NOT NULL,
    "fromVersionId" TEXT NOT NULL,
    "toVersionId" TEXT NOT NULL,
    "kind" "FrameworkSyncOperationKind" NOT NULL,
    "performedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "performedById" TEXT,
    "rollbackExpiresAt" TIMESTAMP(3),
    "rolledBackByOperationId" TEXT,
    "undoPayload" JSONB NOT NULL,
    "summary" JSONB NOT NULL,

    CONSTRAINT "FrameworkSyncOperation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FrameworkSyncOperation_rolledBackByOperationId_key"
    ON "FrameworkSyncOperation"("rolledBackByOperationId");
CREATE INDEX "FrameworkSyncOperation_frameworkInstanceId_performedAt_idx"
    ON "FrameworkSyncOperation"("frameworkInstanceId", "performedAt");
CREATE INDEX "FrameworkSyncOperation_frameworkInstanceId_kind_idx"
    ON "FrameworkSyncOperation"("frameworkInstanceId", "kind");

ALTER TABLE "FrameworkSyncOperation" ADD CONSTRAINT
    "FrameworkSyncOperation_frameworkInstanceId_fkey"
    FOREIGN KEY ("frameworkInstanceId") REFERENCES "FrameworkInstance"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FrameworkSyncOperation" ADD CONSTRAINT
    "FrameworkSyncOperation_fromVersionId_fkey"
    FOREIGN KEY ("fromVersionId") REFERENCES "FrameworkVersion"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FrameworkSyncOperation" ADD CONSTRAINT
    "FrameworkSyncOperation_toVersionId_fkey"
    FOREIGN KEY ("toVersionId") REFERENCES "FrameworkVersion"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FrameworkSyncOperation" ADD CONSTRAINT
    "FrameworkSyncOperation_performedById_fkey"
    FOREIGN KEY ("performedById") REFERENCES "Member"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "FrameworkSyncOperation" ADD CONSTRAINT
    "FrameworkSyncOperation_rolledBackByOperationId_fkey"
    FOREIGN KEY ("rolledBackByOperationId") REFERENCES "FrameworkSyncOperation"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- =====================================================================
-- 2. Sync-driven archive on 4 child entities
-- =====================================================================

ALTER TABLE "Control"        ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "Policy"         ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "Task"           ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "RequirementMap" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "Control_organizationId_archivedAt_idx"
    ON "Control"("organizationId", "archivedAt");
CREATE INDEX "Policy_organizationId_archivedAt_idx"
    ON "Policy"("organizationId", "archivedAt");
CREATE INDEX "Task_organizationId_archivedAt_idx"
    ON "Task"("organizationId", "archivedAt");
CREATE INDEX "RequirementMap_frameworkInstanceId_archivedAt_idx"
    ON "RequirementMap"("frameworkInstanceId", "archivedAt");

-- =====================================================================
-- 3. Tighten FrameworkInstance.currentVersionId FK to RESTRICT
-- =====================================================================
-- The May 2 schema-parity migration created this FK with ON DELETE SET NULL.
-- Upstream uses RESTRICT, which is safer (prevents accidentally orphaning a
-- sync operation's fromVersion / toVersion via cascading delete). Zero
-- existing rows reference any FrameworkVersion today, so the constraint
-- cannot fail on existing data.

ALTER TABLE "FrameworkInstance" DROP CONSTRAINT
    "FrameworkInstance_currentVersionId_fkey";

ALTER TABLE "FrameworkInstance" ADD CONSTRAINT
    "FrameworkInstance_currentVersionId_fkey"
    FOREIGN KEY ("currentVersionId") REFERENCES "FrameworkVersion"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "FrameworkInstance_currentVersionId_idx"
    ON "FrameworkInstance"("currentVersionId");
