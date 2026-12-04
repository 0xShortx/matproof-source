-- CreateEnum
CREATE TYPE "BreachType" AS ENUM ('CONFIDENTIALITY', 'INTEGRITY', 'AVAILABILITY');

-- CreateEnum
CREATE TYPE "BreachStatus" AS ENUM ('DETECTED', 'UNDER_ASSESSMENT', 'CONTAINED', 'AUTHORITY_NOTIFIED', 'DATA_SUBJECTS_NOTIFIED', 'NO_NOTIFICATION_REQUIRED', 'CLOSED');

-- CreateEnum
CREATE TYPE "BreachRiskLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateTable
CREATE TABLE "breach_incidents" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('brch'::text),
    "organization_id" TEXT NOT NULL,
    "reference" TEXT,
    "title" TEXT NOT NULL,
    "status" "BreachStatus" NOT NULL DEFAULT 'DETECTED',
    "breach_type" "BreachType" NOT NULL DEFAULT 'CONFIDENTIALITY',
    "description" TEXT,
    "occurred_at" TIMESTAMP(3),
    "discovered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "authority_deadline" TIMESTAMP(3) NOT NULL,
    "data_subject_categories" TEXT[],
    "approx_data_subjects" INTEGER,
    "data_categories" TEXT[],
    "approx_records" INTEGER,
    "likely_consequences" TEXT,
    "measures_taken" TEXT,
    "dpo_contact" TEXT,
    "risk_level" "BreachRiskLevel" NOT NULL DEFAULT 'MEDIUM',
    "risk_assessment" TEXT,
    "authority_notification_required" BOOLEAN NOT NULL DEFAULT true,
    "authority_notified_at" TIMESTAMP(3),
    "supervisory_authority" TEXT,
    "authority_reference" TEXT,
    "authority_delay_reason" TEXT,
    "data_subjects_notification_required" BOOLEAN NOT NULL DEFAULT false,
    "data_subjects_notified_at" TIMESTAMP(3),
    "data_subjects_notification_method" TEXT,
    "data_subjects_exemption" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "breach_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "breach_incidents_organization_id_idx" ON "breach_incidents"("organization_id");

-- CreateIndex
CREATE INDEX "breach_incidents_organization_id_status_idx" ON "breach_incidents"("organization_id", "status");

-- CreateIndex
CREATE INDEX "breach_incidents_authority_deadline_idx" ON "breach_incidents"("authority_deadline");

-- AddForeignKey
ALTER TABLE "breach_incidents" ADD CONSTRAINT "breach_incidents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
