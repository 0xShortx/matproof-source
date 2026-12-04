-- Customer-selectable inference provider (Settings → AI assistant).
CREATE TYPE "AiProvider" AS ENUM ('standard', 'mistral');
ALTER TABLE "Organization" ADD COLUMN "aiProvider" "AiProvider" NOT NULL DEFAULT 'standard';
