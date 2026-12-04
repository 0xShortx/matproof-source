-- CreateEnum
CREATE TYPE "EvidenceSubmissionStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "EvidenceFormType" AS ENUM ('board_meeting', 'it_leadership_meeting', 'risk_committee_meeting', 'meeting', 'access_request', 'whistleblower_report', 'penetration_test', 'rbac_matrix', 'infrastructure_inventory', 'employee_performance_evaluation');

-- CreateEnum
CREATE TYPE "OrgChartType" AS ENUM ('interactive', 'uploaded');

-- AlterTable
ALTER TABLE "Finding" ADD COLUMN     "evidenceSubmissionId" TEXT,
ALTER COLUMN "taskId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "jobTitle" TEXT;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "accessRequestFormEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "deviceAgentStepEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "securityTrainingStepEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "whistleblowerReportEnabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "isSubProcessor" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "EvidenceSubmission" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('es'::text),
    "formType" "EvidenceFormType" NOT NULL,
    "status" "EvidenceSubmissionStatus" NOT NULL DEFAULT 'pending',
    "data" JSONB NOT NULL,
    "reviewReason" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submittedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "EvidenceSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrganizationChart" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('oc'::text),
    "name" TEXT,
    "type" "OrgChartType" NOT NULL DEFAULT 'interactive',
    "nodes" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "edges" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "uploadedImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "OrganizationChart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EvidenceSubmission_organizationId_idx" ON "EvidenceSubmission"("organizationId");

-- CreateIndex
CREATE INDEX "EvidenceSubmission_organizationId_formType_idx" ON "EvidenceSubmission"("organizationId", "formType");

-- CreateIndex
CREATE INDEX "EvidenceSubmission_submittedById_idx" ON "EvidenceSubmission"("submittedById");

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationChart_organizationId_key" ON "OrganizationChart"("organizationId");

-- AddForeignKey
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_evidenceSubmissionId_fkey" FOREIGN KEY ("evidenceSubmissionId") REFERENCES "EvidenceSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationChart" ADD CONSTRAINT "OrganizationChart_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
