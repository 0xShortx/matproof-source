-- CreateTable
CREATE TABLE "AnnexIvDocumentVersion" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('axivv'::text),
    "documentId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "versionLabel" TEXT,
    "reason" TEXT,
    "sections" JSONB NOT NULL,
    "aiBomJson" JSONB,
    "contentHash" TEXT NOT NULL,
    "exportS3Key" TEXT,
    "sealedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sealedById" TEXT,

    CONSTRAINT "AnnexIvDocumentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AnnexIvDocumentVersion_documentId_versionNumber_key" ON "AnnexIvDocumentVersion"("documentId", "versionNumber");

-- CreateIndex
CREATE INDEX "AnnexIvDocumentVersion_organizationId_sealedAt_idx" ON "AnnexIvDocumentVersion"("organizationId", "sealedAt" DESC);

-- CreateIndex
CREATE INDEX "AnnexIvDocumentVersion_contentHash_idx" ON "AnnexIvDocumentVersion"("contentHash");

-- AddForeignKey
ALTER TABLE "AnnexIvDocumentVersion" ADD CONSTRAINT "AnnexIvDocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "AnnexIvDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnexIvDocumentVersion" ADD CONSTRAINT "AnnexIvDocumentVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnexIvDocumentVersion" ADD CONSTRAINT "AnnexIvDocumentVersion_sealedById_fkey" FOREIGN KEY ("sealedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
