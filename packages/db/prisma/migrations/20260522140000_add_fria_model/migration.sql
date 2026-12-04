-- Fundamental Rights Impact Assessment (EU AI Act Art. 27).
-- Required for high-risk AI systems deployed by public bodies, private
-- entities providing public services, and Annex III(5)(b)-(c) deployers
-- (credit + life/health insurance). One AiSystem -> many FRIAs over time
-- (first use -> substantial modification -> periodic review).

-- CreateEnum
CREATE TYPE "FriaStatus" AS ENUM ('draft', 'in_review', 'approved', 'needs_update', 'archived');

-- CreateEnum
CREATE TYPE "FriaReason" AS ENUM ('first_use', 'substantial_modification', 'periodic_review');

-- CreateTable
CREATE TABLE "Fria" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('fria'::text),
    "aiSystemId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "status" "FriaStatus" NOT NULL DEFAULT 'draft',
    "reasonForAssessment" "FriaReason" NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "nextReviewAt" TIMESTAMP(3),
    "systemDescription" JSONB,
    "affectedPersons" JSONB,
    "riskEvaluation" JSONB,
    "humanOversightMeasures" JSONB,
    "riskMitigation" JSONB,
    "llmDraft" JSONB,
    "llmDraftedAt" TIMESTAMP(3),
    "llmConfidence" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Fria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Fria_aiSystemId_idx" ON "Fria"("aiSystemId");

-- CreateIndex
CREATE INDEX "Fria_organizationId_status_idx" ON "Fria"("organizationId", "status");

-- AddForeignKey
ALTER TABLE "Fria" ADD CONSTRAINT "Fria_aiSystemId_fkey" FOREIGN KEY ("aiSystemId") REFERENCES "AiSystem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fria" ADD CONSTRAINT "Fria_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fria" ADD CONSTRAINT "Fria_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
