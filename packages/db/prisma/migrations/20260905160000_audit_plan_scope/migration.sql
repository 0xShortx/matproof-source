-- Structured scope for audit plans (F-007).
--
-- Written from `prisma migrate diff --from-empty --to-schema`, which reads the
-- datamodel and touches no database. `prisma migrate dev` is not safe in this
-- repo: .env points DIRECT_DATABASE_URL at production.

-- AlterTable
ALTER TABLE "Workpaper" ADD COLUMN "auditPlanScopeId" TEXT;

-- CreateTable
CREATE TABLE "AuditPlanScope" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aps'::text),
    "auditPlanId" TEXT NOT NULL,
    "vendorId" TEXT,
    "controlId" TEXT,
    "frameworkInstanceId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditPlanScope_pkey" PRIMARY KEY ("id")
);

-- A scope row points at exactly one thing. Prisma cannot express this, so it
-- lives here. Without it a row could name a vendor AND a control, or nothing at
-- all, and every reader would have to guess which field to trust.
ALTER TABLE "AuditPlanScope" ADD CONSTRAINT "AuditPlanScope_exactly_one_target"
    CHECK (num_nonnulls("vendorId", "controlId", "frameworkInstanceId") = 1);

-- CreateIndex
CREATE INDEX "AuditPlanScope_auditPlanId_idx" ON "AuditPlanScope"("auditPlanId");

-- CreateIndex
-- Postgres treats NULLs as distinct. That is deliberate here: these block the
-- same vendor twice on one plan, while still allowing many control rows (whose
-- vendorId is NULL) on that same plan.
CREATE UNIQUE INDEX "AuditPlanScope_auditPlanId_vendorId_key" ON "AuditPlanScope"("auditPlanId", "vendorId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditPlanScope_auditPlanId_controlId_key" ON "AuditPlanScope"("auditPlanId", "controlId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditPlanScope_auditPlanId_frameworkInstanceId_key" ON "AuditPlanScope"("auditPlanId", "frameworkInstanceId");

-- AddForeignKey
ALTER TABLE "Workpaper" ADD CONSTRAINT "Workpaper_auditPlanScopeId_fkey" FOREIGN KEY ("auditPlanScopeId") REFERENCES "AuditPlanScope"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlanScope" ADD CONSTRAINT "AuditPlanScope_auditPlanId_fkey" FOREIGN KEY ("auditPlanId") REFERENCES "AuditPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlanScope" ADD CONSTRAINT "AuditPlanScope_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlanScope" ADD CONSTRAINT "AuditPlanScope_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditPlanScope" ADD CONSTRAINT "AuditPlanScope_frameworkInstanceId_fkey" FOREIGN KEY ("frameworkInstanceId") REFERENCES "FrameworkInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
