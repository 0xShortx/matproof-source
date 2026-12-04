-- Track live FRIA AI-draft generation so the UI can show a "Generating..."
-- badge that auto-resolves when the Trigger.dev fria-generator task
-- completes. triggerRunId is set by POST /generate-draft after
-- tasks.trigger() returns, and cleared by the task itself on both
-- success and failure paths. generationStartedAt lets us spot stuck
-- runs in the future (not surfaced yet).

ALTER TABLE "Fria"
  ADD COLUMN "triggerRunId" TEXT,
  ADD COLUMN "generationStartedAt" TIMESTAMP(3);
