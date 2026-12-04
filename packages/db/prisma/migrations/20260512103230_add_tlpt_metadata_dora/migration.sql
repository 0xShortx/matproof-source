-- AlterTable
ALTER TABLE "security_penetration_test_runs" ADD COLUMN     "is_tlpt" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "threat_actor_ref" TEXT,
ADD COLUMN     "tlpt_scenario" TEXT,
ADD COLUMN     "tlpt_tier" TEXT;

-- CreateIndex
CREATE INDEX "security_penetration_test_runs_is_tlpt_idx" ON "security_penetration_test_runs"("is_tlpt");
