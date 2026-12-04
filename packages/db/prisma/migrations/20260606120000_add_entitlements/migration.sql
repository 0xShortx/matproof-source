-- CreateEnum
CREATE TYPE "EntitlementSource" AS ENUM ('manual', 'stripe', 'trial');

-- CreateTable
CREATE TABLE "Entitlement" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ent'::text),
    "organizationId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source" "EntitlementSource" NOT NULL DEFAULT 'manual',
    "note" TEXT,
    "expiresAt" TIMESTAMP(3),
    "grantedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Entitlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Entitlement_organizationId_idx" ON "Entitlement"("organizationId");

-- CreateIndex
CREATE INDEX "Entitlement_expiresAt_idx" ON "Entitlement"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Entitlement_organizationId_moduleKey_key" ON "Entitlement"("organizationId", "moduleKey");

-- AddForeignKey
ALTER TABLE "Entitlement" ADD CONSTRAINT "Entitlement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: one Entitlement row per module an org currently has (sparse — a
-- row means "entitled"). State preserved exactly from the legacy flags; source
-- inferred (stripe if a paid plan/subscription exists, else manual).
INSERT INTO "Entitlement" ("organizationId", "moduleKey", "enabled", "source", "updatedAt")
SELECT o.id, 'compliance', true,
  (CASE WHEN o.plan::text <> 'free' THEN 'stripe' ELSE 'manual' END)::"EntitlementSource", now()
FROM "Organization" o WHERE o."hasAccess" = true
ON CONFLICT ("organizationId", "moduleKey") DO NOTHING;

INSERT INTO "Entitlement" ("organizationId", "moduleKey", "enabled", "source", "updatedAt")
SELECT o.id, 'pentest', true,
  (CASE WHEN EXISTS (SELECT 1 FROM "pentest_subscriptions" ps WHERE ps."organization_id" = o.id)
        THEN 'stripe' ELSE 'manual' END)::"EntitlementSource", now()
FROM "Organization" o WHERE o."hasPentestAccess" = true
ON CONFLICT ("organizationId", "moduleKey") DO NOTHING;

INSERT INTO "Entitlement" ("organizationId", "moduleKey", "enabled", "source", "updatedAt")
SELECT o.id, 'cloud-posture', true, 'manual'::"EntitlementSource", now()
FROM "Organization" o WHERE o."hasCloudSecurityAccess" = true
ON CONFLICT ("organizationId", "moduleKey") DO NOTHING;
