-- Tier 3A + Fleet sunset Wave 2B: FleetDM is gone. Drop the columns
-- that joined our schema to it. Member.fleetDmLabelId held the per-org
-- Fleet osquery label; Organization.fleetDmLabelId + isFleetSetupCompleted
-- tracked the org-level setup state for the now-decommissioned Fleet
-- container.
--
-- Data loss summary (verified against prod):
--   Member.fleetDmLabelId          → 1 non-null row, dead reference
--   Organization.fleetDmLabelId    → existed, dead reference
--   Organization.isFleetSetupCompleted → 12 non-null rows, no consumer

-- AlterTable
ALTER TABLE "Member" DROP COLUMN "fleetDmLabelId";
ALTER TABLE "Organization" DROP COLUMN "fleetDmLabelId",
DROP COLUMN "isFleetSetupCompleted";
