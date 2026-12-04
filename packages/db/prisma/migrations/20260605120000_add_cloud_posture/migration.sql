-- AlterTable
ALTER TABLE "Finding" ADD COLUMN     "cloudPostureFindingExternalId" TEXT,
ADD COLUMN     "cloudPostureScanId" TEXT;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "hasCloudSecurityAccess" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CloudAccount" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cac'::text),
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "name" TEXT,
    "regions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "encryptedCredentials" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudPostureScan" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cps'::text),
    "organizationId" TEXT NOT NULL,
    "cloudAccountId" TEXT NOT NULL,
    "providerScanId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "webhookTokenHash" TEXT,
    "criticalCount" INTEGER NOT NULL DEFAULT 0,
    "highCount" INTEGER NOT NULL DEFAULT 0,
    "mediumCount" INTEGER NOT NULL DEFAULT 0,
    "lowCount" INTEGER NOT NULL DEFAULT 0,
    "passedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudPostureScan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CloudPostureFinding" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cpf'::text),
    "scanId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "checkId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "severity" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "region" TEXT,
    "remediation" TEXT,
    "frameworks" JSONB,
    "evidence" JSONB,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudPostureFinding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CloudAccount_organizationId_idx" ON "CloudAccount"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CloudAccount_organizationId_provider_accountId_key" ON "CloudAccount"("organizationId", "provider", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "CloudPostureScan_providerScanId_key" ON "CloudPostureScan"("providerScanId");

-- CreateIndex
CREATE INDEX "CloudPostureScan_organizationId_idx" ON "CloudPostureScan"("organizationId");

-- CreateIndex
CREATE INDEX "CloudPostureScan_cloudAccountId_idx" ON "CloudPostureScan"("cloudAccountId");

-- CreateIndex
CREATE INDEX "CloudPostureScan_status_idx" ON "CloudPostureScan"("status");

-- CreateIndex
CREATE INDEX "CloudPostureFinding_organizationId_idx" ON "CloudPostureFinding"("organizationId");

-- CreateIndex
CREATE INDEX "CloudPostureFinding_scanId_idx" ON "CloudPostureFinding"("scanId");

-- CreateIndex
CREATE INDEX "CloudPostureFinding_severity_idx" ON "CloudPostureFinding"("severity");

-- CreateIndex
CREATE UNIQUE INDEX "CloudPostureFinding_scanId_externalId_key" ON "CloudPostureFinding"("scanId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Finding_cloudPostureScanId_cloudPostureFindingExternalId_key" ON "Finding"("cloudPostureScanId", "cloudPostureFindingExternalId");

-- AddForeignKey
ALTER TABLE "CloudAccount" ADD CONSTRAINT "CloudAccount_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudPostureScan" ADD CONSTRAINT "CloudPostureScan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudPostureScan" ADD CONSTRAINT "CloudPostureScan_cloudAccountId_fkey" FOREIGN KEY ("cloudAccountId") REFERENCES "CloudAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudPostureFinding" ADD CONSTRAINT "CloudPostureFinding_scanId_fkey" FOREIGN KEY ("scanId") REFERENCES "CloudPostureScan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CloudPostureFinding" ADD CONSTRAINT "CloudPostureFinding_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_cloudPostureScanId_fkey" FOREIGN KEY ("cloudPostureScanId") REFERENCES "CloudPostureScan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

