-- CreateEnum
CREATE TYPE "AiSystemExternalSource" AS ENUM ('openai', 'anthropic', 'huggingface', 'wandb', 'bedrock', 'vertex_ai', 'azure_openai', 'databricks', 'sagemaker');

-- AlterTable
ALTER TABLE "AiSystem" ADD COLUMN "externalSource" "AiSystemExternalSource",
ADD COLUMN "externalId" TEXT,
ADD COLUMN "discoveredAt" TIMESTAMP(3),
ADD COLUMN "lastSyncedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "AiSystem_organizationId_externalSource_externalId_key" ON "AiSystem"("organizationId", "externalSource", "externalId");

-- CreateIndex
CREATE INDEX "AiSystem_externalSource_externalId_idx" ON "AiSystem"("externalSource", "externalId");
