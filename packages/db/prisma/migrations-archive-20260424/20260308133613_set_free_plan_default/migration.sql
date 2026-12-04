-- AlterTable - change default plan for new organizations from 'starter' to 'free'
ALTER TABLE "Organization" ALTER COLUMN "plan" SET DEFAULT 'free';
