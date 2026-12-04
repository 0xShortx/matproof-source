
-- CreateTable
CREATE TABLE "EvidenceBundle" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('eb'::text),
    "bundleDigest" TEXT NOT NULL,
    "formatVersion" INTEGER NOT NULL DEFAULT 1,
    "scopeKind" TEXT NOT NULL,
    "taskId" TEXT,
    "fileCount" INTEGER NOT NULL,
    "totalBytes" BIGINT NOT NULL,
    "heldRuns" INTEGER NOT NULL DEFAULT 0,
    "signature" TEXT,
    "keyId" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "EvidenceBundle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceBundle_bundleDigest_key" ON "EvidenceBundle"("bundleDigest");

-- CreateIndex
CREATE INDEX "EvidenceBundle_organizationId_createdAt_idx" ON "EvidenceBundle"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "EvidenceBundle_organizationId_taskId_idx" ON "EvidenceBundle"("organizationId", "taskId");

-- AddForeignKey
ALTER TABLE "EvidenceBundle" ADD CONSTRAINT "EvidenceBundle_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

