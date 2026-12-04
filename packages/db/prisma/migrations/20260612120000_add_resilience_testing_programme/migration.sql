-- DORA Digital Operational Resilience Testing Programme (Art. 24–27).
-- A programme-level artifact rolling pentest runs (esp. TLPT) up into
-- auditor-ready DORA resilience-testing evidence per period. Mirrors the
-- Fria / AnnexIvDocument generator pattern (per-section JSON + llmDraft).

CREATE TYPE "ResilienceProgrammeStatus" AS ENUM ('draft', 'in_review', 'approved', 'needs_update', 'archived');

CREATE TABLE "ResilienceTestingProgramme" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rtp'::text),
    "organizationId" TEXT NOT NULL,
    "frameworkInstanceId" TEXT NOT NULL,
    "status" "ResilienceProgrammeStatus" NOT NULL DEFAULT 'draft',
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "programmeGovernance" JSONB,
    "testInventory" JSONB,
    "tlptSummary" JSONB,
    "testerIndependence" JSONB,
    "executiveSummary" JSONB,
    "scopeRunIds" JSONB,
    "lastTlptCompletedAt" TIMESTAMP(3),
    "nextTlptDueAt" TIMESTAMP(3),
    "llmDraft" JSONB,
    "llmDraftedAt" TIMESTAMP(3),
    "llmConfidence" DOUBLE PRECISION,
    "triggerRunId" TEXT,
    "generationStartedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "ResilienceTestingProgramme_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ResilienceTestingProgramme_organizationId_frameworkInstanceId_periodStart_key" ON "ResilienceTestingProgramme"("organizationId", "frameworkInstanceId", "periodStart");
CREATE INDEX "ResilienceTestingProgramme_organizationId_status_idx" ON "ResilienceTestingProgramme"("organizationId", "status");
CREATE INDEX "ResilienceTestingProgramme_frameworkInstanceId_idx" ON "ResilienceTestingProgramme"("frameworkInstanceId");

ALTER TABLE "ResilienceTestingProgramme" ADD CONSTRAINT "ResilienceTestingProgramme_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ResilienceTestingProgramme" ADD CONSTRAINT "ResilienceTestingProgramme_frameworkInstanceId_fkey" FOREIGN KEY ("frameworkInstanceId") REFERENCES "FrameworkInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ResilienceTestingProgramme" ADD CONSTRAINT "ResilienceTestingProgramme_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
