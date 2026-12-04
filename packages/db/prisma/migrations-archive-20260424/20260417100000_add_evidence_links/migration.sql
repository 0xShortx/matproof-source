-- CreateTable
CREATE TABLE "EvidenceLink" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('evl'::text),
    "evidenceSubmissionId" TEXT NOT NULL,
    "controlId" TEXT NOT NULL,
    "requirementMapId" TEXT,
    "note" TEXT,
    "linkedById" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EvidenceLink_controlId_idx" ON "EvidenceLink"("controlId");

-- CreateIndex
CREATE INDEX "EvidenceLink_requirementMapId_idx" ON "EvidenceLink"("requirementMapId");

-- CreateIndex
CREATE INDEX "EvidenceLink_organizationId_idx" ON "EvidenceLink"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "EvidenceLink_evidenceSubmissionId_controlId_requirementMapId_key" ON "EvidenceLink"("evidenceSubmissionId", "controlId", "requirementMapId");

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_evidenceSubmissionId_fkey" FOREIGN KEY ("evidenceSubmissionId") REFERENCES "EvidenceSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_requirementMapId_fkey" FOREIGN KEY ("requirementMapId") REFERENCES "RequirementMap"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_linkedById_fkey" FOREIGN KEY ("linkedById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceLink" ADD CONSTRAINT "EvidenceLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
