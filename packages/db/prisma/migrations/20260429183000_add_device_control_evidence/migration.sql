-- CreateTable
CREATE TABLE "DeviceControlEvidence" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('dce'::text),
    "deviceId" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "checkType" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "details" JSONB,
    "lastCheckIn" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceControlEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeviceControlEvidence_requirementId_passed_idx" ON "DeviceControlEvidence"("requirementId", "passed");

-- CreateIndex
CREATE INDEX "DeviceControlEvidence_deviceId_idx" ON "DeviceControlEvidence"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "DeviceControlEvidence_deviceId_requirementId_checkType_key" ON "DeviceControlEvidence"("deviceId", "requirementId", "checkType");

-- AddForeignKey
ALTER TABLE "DeviceControlEvidence" ADD CONSTRAINT "DeviceControlEvidence_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceControlEvidence" ADD CONSTRAINT "DeviceControlEvidence_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "FrameworkEditorRequirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

