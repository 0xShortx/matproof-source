-- RBAC v1 Schema Updates
-- Adds: JWKS expiration, API key prefix/scopes, policy visibility, org role text column

-- Add expiresAt to jwks table
ALTER TABLE "jwks" ADD COLUMN "expiresAt" TIMESTAMP(3);

-- Add keyPrefix and scopes to ApiKey
ALTER TABLE "ApiKey" ADD COLUMN "keyPrefix" TEXT;
ALTER TABLE "ApiKey" ADD COLUMN "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[];
CREATE INDEX "ApiKey_keyPrefix_idx" ON "ApiKey"("keyPrefix");

-- Add PolicyVisibility enum and fields to Policy
CREATE TYPE "PolicyVisibility" AS ENUM ('ALL', 'DEPARTMENT');
ALTER TABLE "Policy" ADD COLUMN "visibility" "PolicyVisibility" NOT NULL DEFAULT 'ALL';
ALTER TABLE "Policy" ADD COLUMN "visibleToDepartments" "Departments"[] DEFAULT ARRAY[]::"Departments"[];

-- Update organization_role permissions column to TEXT type (for better-auth compatibility)
-- Only needed if the column was previously jsonb; safe to skip if already text
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'organization_role' AND column_name = 'permissions' AND data_type = 'jsonb'
  ) THEN
    ALTER TABLE "organization_role" ALTER COLUMN "permissions" TYPE TEXT USING permissions::TEXT;
  END IF;
END $$;

-- Drop @map column name mappings from organization_role if they exist (align with upstream)
-- The column names in the actual DB may differ from Prisma @map directives
-- This is handled by Prisma's schema, no SQL needed
