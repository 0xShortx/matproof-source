-- CreateTable
CREATE TABLE "asset_change_log" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('acl'::text),
    "asset_id" TEXT,
    "organization_id" TEXT NOT NULL,
    "changed_by_id" TEXT,
    "change_type" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "changed_fields" TEXT[],
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_change_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "asset_change_log_asset_id_changed_at_idx" ON "asset_change_log"("asset_id", "changed_at" DESC);

-- CreateIndex
CREATE INDEX "asset_change_log_organization_id_changed_at_idx" ON "asset_change_log"("organization_id", "changed_at" DESC);

-- CreateIndex
CREATE INDEX "asset_change_log_changed_by_id_idx" ON "asset_change_log"("changed_by_id");

-- AddForeignKey
ALTER TABLE "asset_change_log" ADD CONSTRAINT "asset_change_log_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_change_log" ADD CONSTRAINT "asset_change_log_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_change_log" ADD CONSTRAINT "asset_change_log_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
