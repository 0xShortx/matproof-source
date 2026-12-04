-- AlterTable
ALTER TABLE "ICTIncident" ADD COLUMN     "affected_member_states_count" INTEGER,
ADD COLUMN     "affected_transactions_count" INTEGER,
ADD COLUMN     "critical_services_affected" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "data_loss_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "economic_impact_direct_eur" DECIMAL(65,30),
ADD COLUMN     "economic_impact_indirect_eur" DECIMAL(65,30),
ADD COLUMN     "is_major" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "major_classification_reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "reputational_impact_level" TEXT,
ADD COLUMN     "service_downtime_minutes" INTEGER;
