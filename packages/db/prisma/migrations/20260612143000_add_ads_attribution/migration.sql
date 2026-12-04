-- Google Ads attribution + offline-conversion log (ads-engine 2026-06).
-- Organization.attribution holds the first-touch mp_tracking payload from
-- the landing site; ads_conversions logs funnel events (trial start,
-- subscription starts, pentest overage) for the Google Ads uploader cron.

ALTER TABLE "Organization" ADD COLUMN "attribution" JSONB;

CREATE TABLE "ads_conversions" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('adsc'::text),
    "organization_id" TEXT,
    "gclid" TEXT,
    "gbraid" TEXT,
    "wbraid" TEXT,
    "event_name" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "value_cents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploaded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ads_conversions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ads_conversions_event_name_source_id_key" ON "ads_conversions"("event_name", "source_id");

CREATE INDEX "ads_conversions_uploaded_at_occurred_at_idx" ON "ads_conversions"("uploaded_at", "occurred_at");

CREATE INDEX "ads_conversions_organization_id_idx" ON "ads_conversions"("organization_id");

ALTER TABLE "ads_conversions" ADD CONSTRAINT "ads_conversions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
