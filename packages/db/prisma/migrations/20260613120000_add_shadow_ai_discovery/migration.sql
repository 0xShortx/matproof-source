-- Shadow AI Discovery: surface AI tools an org's people actually use (from
-- endpoint installed-apps + OAuth grants) that aren't in the AI System
-- registry. Triaging a signal can promote it into AiSystem (externalSource =
-- shadow_device / shadow_oauth).

-- New AiSystem external-source values for sanctioned shadow tools.
ALTER TYPE "AiSystemExternalSource" ADD VALUE 'shadow_device';
ALTER TYPE "AiSystemExternalSource" ADD VALUE 'shadow_oauth';

-- Shadow-AI signal enums.
CREATE TYPE "ShadowAiSource" AS ENUM ('device', 'oauth');
CREATE TYPE "ShadowAiSignalStatus" AS ENUM ('discovered', 'under_review', 'sanctioned', 'prohibited', 'ignored');

-- AI-tool flags on the existing installed-app inventory.
ALTER TABLE "DeviceInstalledApp" ADD COLUMN "isAiTool" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DeviceInstalledApp" ADD COLUMN "aiToolKey" TEXT;
CREATE INDEX "DeviceInstalledApp_isAiTool_idx" ON "DeviceInstalledApp"("isAiTool");

-- Shadow-AI signals (deduped per org + tool + source).
CREATE TABLE "ShadowAiSignal" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sas'::text),
    "organizationId" TEXT NOT NULL,
    "toolKey" TEXT NOT NULL,
    "toolLabel" TEXT NOT NULL,
    "source" "ShadowAiSource" NOT NULL,
    "status" "ShadowAiSignalStatus" NOT NULL DEFAULT 'discovered',
    "deviceCount" INTEGER NOT NULL DEFAULT 0,
    "userCount" INTEGER NOT NULL DEFAULT 0,
    "evidence" JSONB,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aiSystemId" TEXT,
    "triagedAt" TIMESTAMP(3),
    "triagedById" TEXT,
    "triageNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShadowAiSignal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ShadowAiSignal_organizationId_toolKey_source_key" ON "ShadowAiSignal"("organizationId", "toolKey", "source");
CREATE INDEX "ShadowAiSignal_organizationId_status_idx" ON "ShadowAiSignal"("organizationId", "status");

ALTER TABLE "ShadowAiSignal" ADD CONSTRAINT "ShadowAiSignal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShadowAiSignal" ADD CONSTRAINT "ShadowAiSignal_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShadowAiSignal" ADD CONSTRAINT "ShadowAiSignal_triagedById_fkey" FOREIGN KEY ("triagedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
