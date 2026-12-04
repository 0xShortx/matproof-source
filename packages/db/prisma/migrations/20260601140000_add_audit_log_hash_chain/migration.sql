-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "prevHash" TEXT,
ADD COLUMN     "rowHash" TEXT,
ADD COLUMN     "seq" BIGSERIAL NOT NULL;

