-- CreateTable
CREATE TABLE "asset_stride_analyses" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('stride'::text),
    "asset_id" TEXT NOT NULL,
    "spoofing" BOOLEAN NOT NULL DEFAULT false,
    "tampering" BOOLEAN NOT NULL DEFAULT false,
    "repudiation" BOOLEAN NOT NULL DEFAULT false,
    "information_disclosure" BOOLEAN NOT NULL DEFAULT false,
    "denial_of_service" BOOLEAN NOT NULL DEFAULT false,
    "elevation_of_privilege" BOOLEAN NOT NULL DEFAULT false,
    "spoofing_notes" TEXT,
    "tampering_notes" TEXT,
    "repudiation_notes" TEXT,
    "information_disclosure_notes" TEXT,
    "denial_of_service_notes" TEXT,
    "elevation_of_privilege_notes" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_stride_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "asset_stride_analyses_asset_id_key" ON "asset_stride_analyses"("asset_id");

-- CreateIndex
CREATE INDEX "asset_stride_analyses_reviewed_by_idx" ON "asset_stride_analyses"("reviewed_by");

-- AddForeignKey
ALTER TABLE "asset_stride_analyses" ADD CONSTRAINT "asset_stride_analyses_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_stride_analyses" ADD CONSTRAINT "asset_stride_analyses_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
