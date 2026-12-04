-- CreateEnum
CREATE TYPE "CsrdWave" AS ENUM ('wave_1', 'wave_2', 'wave_3', 'wave_4', 'omnibus_amended');

-- CreateEnum
CREATE TYPE "CsrdAssuranceLevel" AS ENUM ('limited', 'reasonable');

-- CreateEnum
CREATE TYPE "CsrdDeadlineStatus" AS ENUM ('not_started', 'planning', 'data_collection', 'reporting', 'under_assurance', 'filed');

-- CreateTable
CREATE TABLE "CsrdRegulatoryDeadline" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('crd'::text),
    "organizationId" TEXT NOT NULL,
    "wave" "CsrdWave" NOT NULL,
    "firstReportingYear" INTEGER NOT NULL,
    "reportDueDate" TIMESTAMP(3) NOT NULL,
    "dmaDeadline" TIMESTAMP(3) NOT NULL,
    "dataCollectionStart" TIMESTAMP(3) NOT NULL,
    "assuranceLevel" "CsrdAssuranceLevel" NOT NULL DEFAULT 'limited',
    "assuranceDeadline" TIMESTAMP(3),
    "status" "CsrdDeadlineStatus" NOT NULL DEFAULT 'not_started',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsrdRegulatoryDeadline_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CsrdRegulatoryDeadline_organizationId_key" ON "CsrdRegulatoryDeadline"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdRegulatoryDeadline_organizationId_idx" ON "CsrdRegulatoryDeadline"("organizationId");

-- CreateIndex
CREATE INDEX "CsrdRegulatoryDeadline_wave_idx" ON "CsrdRegulatoryDeadline"("wave");

-- AddForeignKey
ALTER TABLE "CsrdRegulatoryDeadline" ADD CONSTRAINT "CsrdRegulatoryDeadline_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
