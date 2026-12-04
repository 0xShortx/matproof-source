-- CreateEnum
CREATE TYPE "DsarRequestType" AS ENUM ('ACCESS', 'RECTIFICATION', 'ERASURE', 'RESTRICTION', 'PORTABILITY', 'OBJECTION', 'AUTOMATED_DECISION');

-- CreateEnum
CREATE TYPE "DsarStatus" AS ENUM ('RECEIVED', 'IDENTITY_VERIFICATION', 'IN_PROGRESS', 'FULFILLED', 'PARTIALLY_FULFILLED', 'REFUSED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "dsar_requests" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('dsar'::text),
    "organization_id" TEXT NOT NULL,
    "request_type" "DsarRequestType" NOT NULL,
    "status" "DsarStatus" NOT NULL DEFAULT 'RECEIVED',
    "requester_name" TEXT,
    "requester_email" TEXT,
    "requester_details" TEXT,
    "identity_verified" BOOLEAN NOT NULL DEFAULT false,
    "identity_verification_note" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_at" TIMESTAMP(3) NOT NULL,
    "extended" BOOLEAN NOT NULL DEFAULT false,
    "extended_until" TIMESTAMP(3),
    "extension_reason" TEXT,
    "fulfilled_at" TIMESTAMP(3),
    "response_summary" TEXT,
    "refusal_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dsar_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dsar_requests_organization_id_idx" ON "dsar_requests"("organization_id");

-- CreateIndex
CREATE INDEX "dsar_requests_organization_id_status_idx" ON "dsar_requests"("organization_id", "status");

-- CreateIndex
CREATE INDEX "dsar_requests_due_at_idx" ON "dsar_requests"("due_at");

-- AddForeignKey
ALTER TABLE "dsar_requests" ADD CONSTRAINT "dsar_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
