-- CreateEnum
CREATE TYPE "ICTIncidentStatus" AS ENUM ('open', 'detected', 'investigating', 'contained', 'resolved', 'closed');

-- CreateEnum
CREATE TYPE "ICTIncidentSeverity" AS ENUM ('critical', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "ICTIncidentCategory" AS ENUM ('cyber_attack', 'system_failure', 'data_breach', 'third_party', 'human_error', 'natural_disaster', 'other');

-- AlterEnum
ALTER TYPE "AuditLogEntityType" ADD VALUE 'ict_incident';

-- AlterEnum
ALTER TYPE "CommentEntityType" ADD VALUE 'ict_incident';

-- CreateTable
CREATE TABLE "ICTIncident" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('inc'::text),
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ICTIncidentStatus" NOT NULL DEFAULT 'open',
    "severity" "ICTIncidentSeverity" NOT NULL DEFAULT 'medium',
    "category" "ICTIncidentCategory" NOT NULL DEFAULT 'other',
    "affectedServices" TEXT,
    "affectedClientsEstimate" INTEGER,
    "geographicSpread" TEXT,
    "economicImpact" DECIMAL(65,30),
    "dataLossOccurred" BOOLEAN NOT NULL DEFAULT false,
    "detectedAt" TIMESTAMP(3),
    "classifiedAt" TIMESTAMP(3),
    "containedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "rootCause" TEXT,
    "containmentActions" TEXT,
    "resolutionNotes" TEXT,
    "lessonsLearned" TEXT,
    "bafinReportRequired" BOOLEAN NOT NULL DEFAULT false,
    "bafinReferenceNumber" TEXT,
    "bafinInitialReportAt" TIMESTAMP(3),
    "bafinIntermediateReportAt" TIMESTAMP(3),
    "bafinFinalReportAt" TIMESTAMP(3),
    "recoveryTimeObjective" INTEGER,
    "recoveryPointObjective" INTEGER,
    "actualRecoveryTime" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "reportedById" TEXT NOT NULL,
    "assigneeId" TEXT,
    "relatedVendorId" TEXT,

    CONSTRAINT "ICTIncident_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ICTIncident_organizationId_status_idx" ON "ICTIncident"("organizationId", "status");

-- CreateIndex
CREATE INDEX "ICTIncident_severity_idx" ON "ICTIncident"("severity");

-- CreateIndex
CREATE INDEX "ICTIncident_detectedAt_idx" ON "ICTIncident"("detectedAt");

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_relatedVendorId_fkey" FOREIGN KEY ("relatedVendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
