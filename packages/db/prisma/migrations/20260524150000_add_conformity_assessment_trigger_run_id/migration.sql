-- Track live conformity-checklist-task runs so the UI can show a
-- "Generating conformity checklist..." badge after the user classifies
-- a high-risk AI system. triggerRunId is set when the task fires from
-- ai-systems.service.classify() and cleared by the task itself on both
-- success and failure paths. Mirrors the Fria.triggerRunId pattern.

ALTER TABLE "AiConformityAssessment"
  ADD COLUMN "triggerRunId" TEXT,
  ADD COLUMN "generationStartedAt" TIMESTAMP(3);
