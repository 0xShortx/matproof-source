-- AlterTable: snapshot first-touch attribution at signup. All nullable, no
-- backfill needed (existing users will simply have NULL signup fields).
ALTER TABLE "User"
  ADD COLUMN "signupSource"     TEXT,
  ADD COLUMN "signupProduct"    TEXT,
  ADD COLUMN "signupReferrer"   TEXT,
  ADD COLUMN "signupUtm"        JSONB,
  ADD COLUMN "signupLandingUrl" TEXT,
  ADD COLUMN "twentyPersonId"   TEXT;

CREATE INDEX "User_signupSource_idx"  ON "User"("signupSource");
CREATE INDEX "User_signupProduct_idx" ON "User"("signupProduct");
