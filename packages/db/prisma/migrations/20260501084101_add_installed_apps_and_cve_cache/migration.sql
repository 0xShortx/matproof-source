-- AlterTable
ALTER TABLE "Device" ADD COLUMN     "vulnerableAppsCount" INTEGER;

-- CreateTable
CREATE TABLE "DeviceInstalledApp" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('dia'::text),
    "deviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "bundleId" TEXT,
    "path" TEXT,
    "cpe" TEXT,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceInstalledApp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CveCacheEntry" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cve'::text),
    "cpe" TEXT NOT NULL,
    "vulns" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CveCacheEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeviceInstalledApp_deviceId_idx" ON "DeviceInstalledApp"("deviceId");

-- CreateIndex
CREATE INDEX "DeviceInstalledApp_cpe_idx" ON "DeviceInstalledApp"("cpe");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceInstalledApp_deviceId_name_version_key" ON "DeviceInstalledApp"("deviceId", "name", "version");

-- CreateIndex
CREATE UNIQUE INDEX "CveCacheEntry_cpe_key" ON "CveCacheEntry"("cpe");

-- CreateIndex
CREATE INDEX "CveCacheEntry_expiresAt_idx" ON "CveCacheEntry"("expiresAt");

-- AddForeignKey
ALTER TABLE "DeviceInstalledApp" ADD CONSTRAINT "DeviceInstalledApp_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;
