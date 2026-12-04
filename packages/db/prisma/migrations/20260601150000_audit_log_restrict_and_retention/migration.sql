-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_organizationId_fkey";

-- CreateTable
CREATE TABLE "RetainedAuditLog" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('rau'::text),
    "originalId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "organizationName" TEXT,
    "seq" BIGINT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "memberId" TEXT,
    "entityType" "AuditLogEntityType",
    "entityId" TEXT,
    "description" TEXT,
    "data" JSONB NOT NULL,
    "prevHash" TEXT,
    "rowHash" TEXT,
    "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RetainedAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RetainedAuditLog_organizationId_idx" ON "RetainedAuditLog"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditLog_seq_key" ON "AuditLog"("seq");

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

