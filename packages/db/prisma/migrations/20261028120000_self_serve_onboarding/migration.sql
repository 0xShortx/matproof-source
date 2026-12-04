-- Self-serve onboarding: pricing inputs, connect-step hint, demo sandboxes.
ALTER TABLE "Organization" ADD COLUMN "employeeCount" INTEGER;
ALTER TABLE "Organization" ADD COLUMN "identityProvider" TEXT;
ALTER TABLE "Organization" ADD COLUMN "budgetBand" TEXT;
ALTER TABLE "Organization" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Organization" ADD COLUMN "demoExpiresAt" TIMESTAMP(3);
CREATE INDEX "Organization_isDemo_demoExpiresAt_idx" ON "Organization"("isDemo", "demoExpiresAt");
