-- CreateEnum
CREATE TYPE "RopaRole" AS ENUM ('CONTROLLER', 'PROCESSOR');

-- CreateEnum
CREATE TYPE "RopaStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'NEEDS_UPDATE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RopaLegalBasis" AS ENUM ('CONSENT', 'CONTRACT', 'LEGAL_OBLIGATION', 'VITAL_INTERESTS', 'PUBLIC_INTEREST', 'LEGITIMATE_INTERESTS');

-- CreateTable
CREATE TABLE "ropa_records" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ropa'::text),
    "organization_id" TEXT NOT NULL,
    "role" "RopaRole" NOT NULL DEFAULT 'CONTROLLER',
    "status" "RopaStatus" NOT NULL DEFAULT 'DRAFT',
    "activity_name" TEXT NOT NULL,
    "controller_name" TEXT,
    "joint_controller_name" TEXT,
    "representative_name" TEXT,
    "dpo_contact" TEXT,
    "purpose" TEXT,
    "legal_basis" "RopaLegalBasis",
    "legal_basis_note" TEXT,
    "data_subject_categories" TEXT[],
    "data_categories" TEXT[],
    "special_categories" BOOLEAN NOT NULL DEFAULT false,
    "special_category_basis" TEXT,
    "recipient_categories" TEXT[],
    "processing_categories" TEXT[],
    "transfers_outside_eea" BOOLEAN NOT NULL DEFAULT false,
    "transfer_destinations" TEXT[],
    "transfer_mechanism" TEXT,
    "transfer_safeguards" TEXT,
    "retention_period" TEXT,
    "technical_measures" TEXT[],
    "organizational_measures" TEXT[],
    "seeded_from_dpia" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ropa_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ropa_records_organization_id_idx" ON "ropa_records"("organization_id");

-- CreateIndex
CREATE INDEX "ropa_records_organization_id_status_idx" ON "ropa_records"("organization_id", "status");

-- CreateIndex
CREATE INDEX "ropa_records_role_idx" ON "ropa_records"("role");

-- AddForeignKey
ALTER TABLE "ropa_records" ADD CONSTRAINT "ropa_records_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
