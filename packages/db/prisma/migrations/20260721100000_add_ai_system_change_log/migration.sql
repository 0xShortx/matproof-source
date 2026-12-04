-- CreateEnum
CREATE TYPE "AiModificationVerdict" AS ENUM ('none', 'minor', 'substantial', 'needs_review');

-- CreateTable
CREATE TABLE "ai_system_change_log" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aicl'::text),
    "ai_system_id" TEXT,
    "organization_id" TEXT NOT NULL,
    "changed_by_id" TEXT,
    "change_type" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "changed_fields" TEXT[],
    "verdict" "AiModificationVerdict" NOT NULL DEFAULT 'needs_review',
    "rationale" TEXT,
    "triggered_by" TEXT[],
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_system_change_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_system_change_log_ai_system_id_changed_at_idx" ON "ai_system_change_log"("ai_system_id", "changed_at" DESC);

-- CreateIndex
CREATE INDEX "ai_system_change_log_organization_id_changed_at_idx" ON "ai_system_change_log"("organization_id", "changed_at" DESC);

-- CreateIndex
CREATE INDEX "ai_system_change_log_organization_id_verdict_idx" ON "ai_system_change_log"("organization_id", "verdict");

-- CreateIndex
CREATE INDEX "ai_system_change_log_changed_by_id_idx" ON "ai_system_change_log"("changed_by_id");

-- AddForeignKey
ALTER TABLE "ai_system_change_log" ADD CONSTRAINT "ai_system_change_log_ai_system_id_fkey" FOREIGN KEY ("ai_system_id") REFERENCES "AiSystem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_system_change_log" ADD CONSTRAINT "ai_system_change_log_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_system_change_log" ADD CONSTRAINT "ai_system_change_log_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_system_change_log" ADD CONSTRAINT "ai_system_change_log_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
