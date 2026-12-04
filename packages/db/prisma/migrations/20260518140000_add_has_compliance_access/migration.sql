-- AlterTable: hard cross-product gate for the compliance product.
-- Pentest-only customers (paid €299/€1,490 Sentinel without a compliance
-- subscription) get false here and are redirected away from compliance
-- routes to their pentest dashboard.
--
-- Column defaults to true so the schema change itself preserves access
-- for every existing row. The one-time UPDATE below then flips it to
-- false for orgs that genuinely have no compliance entitlement (no
-- paid plan, no active trial).
ALTER TABLE "Organization"
  ADD COLUMN "hasComplianceAccess" BOOLEAN NOT NULL DEFAULT TRUE;

-- Backfill: revoke compliance access from orgs that never had it.
-- Conditions for KEEPING access:
--   • plan is starter / professional / enterprise (paying compliance
--     customer — even if technically also on a free trial), OR
--   • plan is free but trial is still active or hasn't been set
--     (preserves trial users), OR
--   • hasAccess = true (admin granted, e.g. internal accounts).
-- Anything else (free plan + expired trial + hasAccess=false) → false.
UPDATE "Organization"
SET "hasComplianceAccess" = FALSE
WHERE "plan" = 'free'
  AND "trialEndsAt" IS NOT NULL
  AND "trialEndsAt" < NOW()
  AND "hasAccess" = FALSE;
