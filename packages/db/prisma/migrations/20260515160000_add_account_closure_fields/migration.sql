-- AlterTable: graceful account-closure flow.
-- Set when an owner requests "Close account & end contract" from
-- Settings -> Billing. Daily cron processes orgs whose
-- `closureScheduledFor` is past and hard-deletes them via the same
-- hardened path as `deleteOrganizationAction` (PR #150). Cleared
-- when the user clicks "Keep my account" during the grace window.
-- All nullable, no backfill needed.
ALTER TABLE "Organization"
  ADD COLUMN "closureRequestedAt"       TIMESTAMP(3),
  ADD COLUMN "closureScheduledFor"      TIMESTAMP(3),
  ADD COLUMN "closureRequestedByUserId" TEXT;

-- Cron scans `closureScheduledFor < now()` once per day; an index pays for
-- itself even at low volume because it lets the planner skip the table scan
-- and the column is sparse (NULL on 99%+ of rows).
CREATE INDEX "Organization_closureScheduledFor_idx"
  ON "Organization"("closureScheduledFor")
  WHERE "closureScheduledFor" IS NOT NULL;
