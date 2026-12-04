-- CreateEnum
CREATE TYPE "AnnexIvConnectorSource" AS ENUM ('huggingface', 'mlflow', 'github', 'sagemaker', 'vertex_ai');

-- CreateEnum
CREATE TYPE "AnnexIvSyncStatus" AS ENUM ('success', 'no_change', 'failed');

-- AlterTable
ALTER TABLE "AnnexIvDocument" ADD COLUMN     "sectionFreshness" JSONB,
ADD COLUMN     "freshnessPolicyDays" INTEGER NOT NULL DEFAULT 90;

-- CreateTable
CREATE TABLE "AnnexIvConnectorConfig" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('axivc'::text),
    "aiSystemId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "source" "AnnexIvConnectorSource" NOT NULL,
    "entityId" TEXT NOT NULL,
    "settings" JSONB,
    "encryptedCredential" JSONB,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "syncIntervalHours" INTEGER NOT NULL DEFAULT 168,
    "nextSyncAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "lastSyncStatus" "AnnexIvSyncStatus",
    "lastSyncError" TEXT,
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnnexIvConnectorConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnnexIvConnectorConfig_aiSystemId_source_key" ON "AnnexIvConnectorConfig"("aiSystemId", "source");

-- CreateIndex
CREATE INDEX "AnnexIvConnectorConfig_organizationId_idx" ON "AnnexIvConnectorConfig"("organizationId");

-- CreateIndex
CREATE INDEX "AnnexIvConnectorConfig_enabled_nextSyncAt_idx" ON "AnnexIvConnectorConfig"("enabled", "nextSyncAt");

-- AddForeignKey
ALTER TABLE "AnnexIvConnectorConfig" ADD CONSTRAINT "AnnexIvConnectorConfig_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnexIvConnectorConfig" ADD CONSTRAINT "AnnexIvConnectorConfig_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
