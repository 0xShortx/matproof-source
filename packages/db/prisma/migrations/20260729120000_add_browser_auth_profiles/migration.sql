-- CreateEnum
CREATE TYPE "BrowserAuthProfileStatus" AS ENUM ('unverified', 'verified', 'needs_reauth', 'blocked');

-- CreateEnum
CREATE TYPE "BrowserAutomationFailureCode" AS ENUM ('needs_reauth', 'needs_user_action', 'rate_limited', 'captcha_blocked', 'timeout', 'browser_session_lost', 'evaluation_failed', 'unknown');

-- CreateEnum
CREATE TYPE "BrowserAutomationFailureStage" AS ENUM ('auth', 'navigation', 'action', 'screenshot', 'evaluation', 'upload', 'session', 'unknown');

-- AlterEnum
-- IF NOT EXISTS matches the convention in 20260504130000: a migration that
-- partially applies and is retried must not fail on the enum value it already
-- added. Safe to add in this transaction because nothing here *uses* 'blocked'
-- as a value — Postgres only forbids using a new enum value in the same
-- transaction that adds it.
ALTER TYPE "BrowserAutomationRunStatus" ADD VALUE IF NOT EXISTS 'blocked';

-- AlterTable
ALTER TABLE "BrowserAutomation" ADD COLUMN     "profileId" TEXT;

-- AlterTable
ALTER TABLE "BrowserAutomationRun" ADD COLUMN     "attemptCount" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "blockedReason" TEXT,
ADD COLUMN     "failureCode" "BrowserAutomationFailureCode",
ADD COLUMN     "failureStage" "BrowserAutomationFailureStage",
ADD COLUMN     "finalUrl" TEXT,
ADD COLUMN     "profileId" TEXT;

-- CreateTable
CREATE TABLE "BrowserAuthProfile" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('bap'::text),
    "organizationId" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "loginIdentity" TEXT NOT NULL DEFAULT '',
    "displayName" TEXT NOT NULL,
    "identifierLabel" TEXT,
    "contextId" TEXT NOT NULL,
    "status" "BrowserAuthProfileStatus" NOT NULL DEFAULT 'unverified',
    "lastVerifiedAt" TIMESTAMP(3),
    "lastAuthCheckUrl" TEXT,
    "blockedReason" TEXT,
    "lastSignInOutcome" TEXT,
    "lastSignInDetail" TEXT,
    "lastSignInAt" TIMESTAMP(3),
    "vaultProvider" TEXT,
    "vaultExternalItemRef" TEXT,
    "vaultConnectionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrowserAuthProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BrowserAuthProfile_organizationId_idx" ON "BrowserAuthProfile"("organizationId");

-- CreateIndex
CREATE INDEX "BrowserAuthProfile_organizationId_hostname_idx" ON "BrowserAuthProfile"("organizationId", "hostname");

-- CreateIndex
CREATE INDEX "BrowserAuthProfile_status_idx" ON "BrowserAuthProfile"("status");

-- CreateIndex
CREATE UNIQUE INDEX "BrowserAuthProfile_organizationId_hostname_loginIdentity_key" ON "BrowserAuthProfile"("organizationId", "hostname", "loginIdentity");

-- CreateIndex
CREATE INDEX "BrowserAutomation_profileId_idx" ON "BrowserAutomation"("profileId");

-- CreateIndex
CREATE INDEX "BrowserAutomationRun_profileId_idx" ON "BrowserAutomationRun"("profileId");

-- CreateIndex
CREATE INDEX "BrowserAutomationRun_failureCode_idx" ON "BrowserAutomationRun"("failureCode");

-- AddForeignKey
ALTER TABLE "BrowserAuthProfile" ADD CONSTRAINT "BrowserAuthProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrowserAutomation" ADD CONSTRAINT "BrowserAutomation_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "BrowserAuthProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrowserAutomationRun" ADD CONSTRAINT "BrowserAutomationRun_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "BrowserAuthProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

