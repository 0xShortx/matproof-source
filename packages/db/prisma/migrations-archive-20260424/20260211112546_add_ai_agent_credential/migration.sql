-- CreateTable
CREATE TABLE "AiAgentCredential" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('aac'::text),
    "organizationId" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "encryptedPayload" JSONB NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiAgentCredential_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiAgentCredential_organizationId_idx" ON "AiAgentCredential"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "AiAgentCredential_organizationId_integrationId_key" ON "AiAgentCredential"("organizationId", "integrationId");

-- AddForeignKey
ALTER TABLE "AiAgentCredential" ADD CONSTRAINT "AiAgentCredential_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
