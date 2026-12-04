-- AlterTable
ALTER TABLE "Device" ADD COLUMN     "avSignatureFresh" BOOLEAN,
ADD COLUMN     "backupRecent" BOOLEAN,
ADD COLUMN     "firewallEnabled" BOOLEAN,
ADD COLUMN     "osPatchFresh" BOOLEAN;

