-- Browser-extension inventory: the device agent now reports installed browser
-- extensions alongside native apps. Tag each DeviceInstalledApp row with a
-- kind and (for extensions) the store id + browser. The unique key gains
-- `kind` so an app and an extension with the same name+version don't collide.

CREATE TYPE "InstalledAppKind" AS ENUM ('app', 'browser_extension');

ALTER TABLE "DeviceInstalledApp" ADD COLUMN "kind" "InstalledAppKind" NOT NULL DEFAULT 'app';
ALTER TABLE "DeviceInstalledApp" ADD COLUMN "extensionId" TEXT;
ALTER TABLE "DeviceInstalledApp" ADD COLUMN "browser" TEXT;

-- Existing rows are all native apps (default 'app'), so widening the unique
-- key is safe — no current row collides.
DROP INDEX "DeviceInstalledApp_deviceId_name_version_key";
CREATE UNIQUE INDEX "DeviceInstalledApp_deviceId_name_version_kind_key" ON "DeviceInstalledApp"("deviceId", "name", "version", "kind");
