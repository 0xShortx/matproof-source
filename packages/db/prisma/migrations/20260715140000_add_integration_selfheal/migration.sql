-- AlterEnum
-- Self-heal: additive enum value. Postgres cannot add an enum value and use it
-- in the same transaction, so this is kept as its own standalone statement and
-- no row inserts using it occur in this migration.
ALTER TYPE "IntegrationRunStatus" ADD VALUE 'inconclusive';

-- CreateEnum
CREATE TYPE "IntegrationCheckFailureClass" AS ENUM ('execution_error', 'finding');

-- AlterTable
ALTER TABLE "IntegrationCheckRun" ADD COLUMN "failureClass" "IntegrationCheckFailureClass";

-- CreateTable
CREATE TABLE "integration_oauth_errors" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ioe'::text),
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT,
    "provider_slug" TEXT NOT NULL,
    "error_code" TEXT,
    "error_description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_oauth_errors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "integration_oauth_errors_organization_id_provider_slug_idx" ON "integration_oauth_errors"("organization_id", "provider_slug");

-- CreateIndex
CREATE INDEX "integration_oauth_errors_created_at_idx" ON "integration_oauth_errors"("created_at");

-- AddForeignKey
ALTER TABLE "integration_oauth_errors" ADD CONSTRAINT "integration_oauth_errors_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
