-- Migration: Add Device Agent Check-In Table
-- Created: 2025-02-02

-- Create DeviceCheckIn table
CREATE TABLE "DeviceCheckIn" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceId" TEXT NOT NULL UNIQUE,
    "hostname" TEXT NOT NULL,
    "osVersion" TEXT NOT NULL,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firewallEnabled" BOOLEAN NOT NULL DEFAULT false,
    "diskEncryption" BOOLEAN NOT NULL DEFAULT false,
    "automaticUpdates" BOOLEAN NOT NULL DEFAULT false,
    "screenLock" BOOLEAN NOT NULL DEFAULT false,
    "installedApps" TEXT NOT NULL DEFAULT '[]',
    "organizationId" TEXT,
    "memberId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX "DeviceCheckIn_organizationId_idx" ON "DeviceCheckIn"("organizationId");
CREATE INDEX "DeviceCheckIn_memberId_idx" ON "DeviceCheckIn"("memberId");
CREATE INDEX "DeviceCheckIn_lastSeenAt_idx" ON "DeviceCheckIn"("lastSeenAt");

-- Add foreign key constraints (optional - depending on your setup)
-- ALTER TABLE "DeviceCheckIn" ADD CONSTRAINT "DeviceCheckIn_organizationId_fkey" 
--     FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ALTER TABLE "DeviceCheckIn" ADD CONSTRAINT "DeviceCheckIn_memberId_fkey" 
--     FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
