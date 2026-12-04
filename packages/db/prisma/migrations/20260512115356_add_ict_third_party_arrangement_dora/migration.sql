-- CreateTable
CREATE TABLE "ict_third_party_arrangements" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ictp'::text),
    "organization_id" TEXT NOT NULL,
    "vendor_id" TEXT NOT NULL,
    "reference_number" TEXT NOT NULL,
    "function_identifier" TEXT,
    "ict_service_type" TEXT,
    "function_description" TEXT,
    "contract_start_date" TIMESTAMP(3),
    "contract_end_date" TIMESTAMP(3),
    "contract_auto_renewal" BOOLEAN NOT NULL DEFAULT false,
    "contract_notice_days" INTEGER,
    "contract_country" TEXT,
    "supports_cif" BOOLEAN NOT NULL DEFAULT false,
    "substitutability" TEXT,
    "substitutability_reason" TEXT,
    "has_exit_strategy" BOOLEAN NOT NULL DEFAULT false,
    "exit_strategy_last_tested_at" TIMESTAMP(3),
    "subcontractor_summary" TEXT,
    "is_discontinued" BOOLEAN NOT NULL DEFAULT false,
    "discontinuation_reason" TEXT,
    "discontinuation_date" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ict_third_party_arrangements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ict_third_party_arrangements_organization_id_idx" ON "ict_third_party_arrangements"("organization_id");

-- CreateIndex
CREATE INDEX "ict_third_party_arrangements_vendor_id_idx" ON "ict_third_party_arrangements"("vendor_id");

-- CreateIndex
CREATE INDEX "ict_third_party_arrangements_supports_cif_idx" ON "ict_third_party_arrangements"("supports_cif");

-- CreateIndex
CREATE INDEX "ict_third_party_arrangements_is_discontinued_idx" ON "ict_third_party_arrangements"("is_discontinued");

-- CreateIndex
CREATE UNIQUE INDEX "ict_third_party_arrangements_organization_id_reference_numb_key" ON "ict_third_party_arrangements"("organization_id", "reference_number");

-- AddForeignKey
ALTER TABLE "ict_third_party_arrangements" ADD CONSTRAINT "ict_third_party_arrangements_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ict_third_party_arrangements" ADD CONSTRAINT "ict_third_party_arrangements_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
