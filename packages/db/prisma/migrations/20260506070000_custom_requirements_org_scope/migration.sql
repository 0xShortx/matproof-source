-- Mirror PR 1 (FrameworkEditorFramework.organizationId) on
-- FrameworkEditorRequirement so customer-added custom requirements live
-- alongside platform-shipped requirements within the same framework
-- record. Org-scoping is enforced at the API layer in this same PR.
--
-- Purely additive: new column is nullable, no defaults, no backfill.
-- Existing requirement rows all retain organizationId IS NULL and keep
-- behaving as platform-shipped requirements.

ALTER TABLE "FrameworkEditorRequirement"
  ADD COLUMN "organizationId" TEXT;

ALTER TABLE "FrameworkEditorRequirement"
  ADD CONSTRAINT "FrameworkEditorRequirement_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "FrameworkEditorRequirement_organizationId_idx"
  ON "FrameworkEditorRequirement"("organizationId");

CREATE INDEX "FrameworkEditorRequirement_frameworkId_idx"
  ON "FrameworkEditorRequirement"("frameworkId");
