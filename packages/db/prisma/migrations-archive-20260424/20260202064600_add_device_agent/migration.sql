-- CreateTable
CREATE TABLE "device_check_ins" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "osVersion" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firewallEnabled" BOOLEAN NOT NULL DEFAULT false,
    "diskEncryption" BOOLEAN NOT NULL DEFAULT false,
    "automaticUpdates" BOOLEAN NOT NULL DEFAULT false,
    "screenLock" BOOLEAN NOT NULL DEFAULT false,
    "installedApps" JSONB NOT NULL DEFAULT '[]',
    "organizationId" TEXT,
    "memberId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "device_check_ins_deviceId_key" ON "device_check_ins"("deviceId");

-- CreateIndex
CREATE INDEX "device_check_ins_organizationId_idx" ON "device_check_ins"("organizationId");

-- CreateIndex
CREATE INDEX "device_check_ins_memberId_idx" ON "device_check_ins"("memberId");

-- CreateIndex
CREATE INDEX "device_check_ins_lastSeenAt_idx" ON "device_check_ins"("lastSeenAt");

-- AddForeignKey
ALTER TABLE "device_check_ins" ADD CONSTRAINT "device_check_ins_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_check_ins" ADD CONSTRAINT "device_check_ins_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
