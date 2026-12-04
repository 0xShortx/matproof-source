-- CreateEnum
CREATE TYPE "VendorCriticality" AS ENUM ('critical', 'important', 'standard');

-- CreateEnum
CREATE TYPE "ExitStrategyStatus" AS ENUM ('not_started', 'in_progress', 'documented', 'tested');

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "contractEndDate" TIMESTAMP(3),
ADD COLUMN     "contractStartDate" TIMESTAMP(3),
ADD COLUMN     "criticality" "VendorCriticality" NOT NULL DEFAULT 'standard',
ADD COLUMN     "dataProcessingCountry" TEXT,
ADD COLUMN     "exitStrategyStatus" "ExitStrategyStatus" NOT NULL DEFAULT 'not_started',
ADD COLUMN     "hasAuditRights" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hasSubOutsourcing" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "leiCode" TEXT,
ADD COLUMN     "providerCountry" TEXT,
ADD COLUMN     "servicesProvided" TEXT,
ADD COLUMN     "subOutsourcingDetails" TEXT;
