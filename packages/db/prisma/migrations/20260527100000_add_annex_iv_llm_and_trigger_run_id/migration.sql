-- Mirror the FRIA generator polling-status pattern for Annex IV.
-- annex-iv-generator-task populates the 9 section columns + this LLM
-- scaffold snapshot, then clears triggerRunId on completion. UI polls
-- /run-status while triggerRunId is non-null.

ALTER TABLE "AnnexIvDocument"
  ADD COLUMN "llmDraft"            JSONB,
  ADD COLUMN "llmDraftedAt"        TIMESTAMP(3),
  ADD COLUMN "llmConfidence"       DOUBLE PRECISION,
  ADD COLUMN "triggerRunId"        TEXT,
  ADD COLUMN "generationStartedAt" TIMESTAMP(3);
