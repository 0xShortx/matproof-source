-- CreateEnum
CREATE TYPE "CustomerPlan" AS ENUM ('starter', 'professional', 'enterprise');

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "billingEmail" TEXT,
ADD COLUMN     "contractEnd" TIMESTAMP(3),
ADD COLUMN     "contractStart" TIMESTAMP(3),
ADD COLUMN     "monthlyPriceCents" INTEGER,
ADD COLUMN     "plan" "CustomerPlan" NOT NULL DEFAULT 'starter';
