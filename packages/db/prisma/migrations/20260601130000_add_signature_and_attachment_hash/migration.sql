-- CreateEnum
CREATE TYPE "SignatureEntityType" AS ENUM ('evidence_submission', 'policy', 'fria', 'ai_declaration', 'control_test', 'audit_report');

-- AlterTable
ALTER TABLE "Attachment" ADD COLUMN     "hashedAt" TIMESTAMP(3),
ADD COLUMN     "sha256Hash" TEXT;

-- CreateTable
CREATE TABLE "Signature" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sig'::text),
    "organizationId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "entityType" "SignatureEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "algorithm" TEXT NOT NULL DEFAULT 'ed25519',
    "signature" TEXT NOT NULL,
    "publicKeyId" TEXT,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Signature_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Signature_organizationId_entityType_entityId_idx" ON "Signature"("organizationId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "Signature_memberId_idx" ON "Signature"("memberId");

-- AddForeignKey
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

