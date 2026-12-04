-- Add organizationId to FrameworkEditorFramework so customers can own
-- their own frameworks (DORA/NIS2 country-specific overlays etc.) while
-- the existing 11 platform frameworks (organizationId IS NULL) keep
-- behaving exactly as before.
--
-- This migration is purely additive:
--   - the new column is nullable
--   - no defaults, no backfill
--   - no constraint on existing rows
-- Existing platform frameworks (DORA, NIS2, GDPR, BaFin MaRisk, …) all
-- stay with organizationId=NULL and remain visible to every org.

ALTER TABLE "FrameworkEditorFramework"
  ADD COLUMN "organizationId" TEXT;

ALTER TABLE "FrameworkEditorFramework"
  ADD CONSTRAINT "FrameworkEditorFramework_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "FrameworkEditorFramework_organizationId_idx"
  ON "FrameworkEditorFramework"("organizationId");
