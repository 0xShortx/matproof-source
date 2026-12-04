-- CreateEnum
CREATE TYPE "EsrsStandard" AS ENUM ('esrs_2', 'esrs_e1', 'esrs_e2', 'esrs_e3', 'esrs_e4', 'esrs_e5', 'esrs_s1', 'esrs_s2', 'esrs_s3', 'esrs_s4', 'esrs_g1');

-- CreateEnum
CREATE TYPE "CsrdDisclosureStatus" AS ENUM ('not_started', 'in_progress', 'draft', 'under_review', 'approved', 'published');

-- CreateEnum
CREATE TYPE "CraProductClass" AS ENUM ('default_class', 'class_i', 'class_ii', 'critical');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('draft', 'in_development', 'released', 'end_of_life', 'withdrawn');

-- CreateEnum
CREATE TYPE "ProductConformityStatus" AS ENUM ('not_started', 'in_progress', 'compliant', 'non_compliant', 'exempt');

-- CreateEnum
CREATE TYPE "SbomFormat" AS ENUM ('cyclonedx', 'spdx', 'swid');

-- CreateEnum
CREATE TYPE "VulnSeverity" AS ENUM ('critical', 'high', 'medium', 'low', 'none', 'unknown');

-- CreateEnum
CREATE TYPE "VulnStatus" AS ENUM ('open', 'investigating', 'patched', 'mitigated', 'accepted', 'false_positive');

-- CreateEnum
CREATE TYPE "VexStatus" AS ENUM ('not_affected', 'affected', 'fixed', 'under_investigation');

-- AlterEnum
ALTER TYPE "AuditLogEntityType" ADD VALUE 'product';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'sbom';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'product_vulnerability';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'csrd_disclosure';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'csrd_governance';
ALTER TYPE "AuditLogEntityType" ADD VALUE 'csrd_own_ghg';

-- AlterTable ICTIncident: add ENISA + Product fields
ALTER TABLE "ICTIncident" ADD COLUMN "csirtId" TEXT,
ADD COLUMN "enisaEarlyWarningAt" TIMESTAMP(3),
ADD COLUMN "enisaFinalReportAt" TIMESTAMP(3),
ADD COLUMN "enisaIncidentNotificationAt" TIMESTAMP(3),
ADD COLUMN "enisaReportRequired" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "relatedProductId" TEXT;

-- CreateTable CsrdDisclosure
CREATE TABLE "CsrdDisclosure" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('csd'::text),
    "esrsStandard" "EsrsStandard" NOT NULL,
    "disclosureRef" TEXT NOT NULL,
    "disclosureTitle" TEXT,
    "narrativeResponse" TEXT,
    "dataPoints" JSONB,
    "xbrlTags" JSONB,
    "status" "CsrdDisclosureStatus" NOT NULL DEFAULT 'not_started',
    "evidenceS3Keys" TEXT[],
    "evidenceNotes" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "reportingYear" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "CsrdDisclosure_pkey" PRIMARY KEY ("id")
);

-- CreateTable CsrdGovernance
CREATE TABLE "CsrdGovernance" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('csg'::text),
    "reportingYear" INTEGER NOT NULL,
    "boardHasSustainabilityOversight" BOOLEAN NOT NULL DEFAULT false,
    "sustainabilityCommitteeExists" BOOLEAN NOT NULL DEFAULT false,
    "boardSustainabilityExpertise" TEXT,
    "sustainabilityIntegratedInStrategy" BOOLEAN NOT NULL DEFAULT false,
    "strategyNotes" TEXT,
    "sustainabilityLinkedIncentives" BOOLEAN NOT NULL DEFAULT false,
    "incentiveDetails" TEXT,
    "dueDiligenceProcessExists" BOOLEAN NOT NULL DEFAULT false,
    "dueDiligenceDescription" TEXT,
    "sustainabilityRisksInERM" BOOLEAN NOT NULL DEFAULT false,
    "ermIntegrationNotes" TEXT,
    "stakeholderEngagementProcess" TEXT,
    "materialImpactsDescription" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "CsrdGovernance_pkey" PRIMARY KEY ("id")
);

-- CreateTable CsrdOwnGhg
CREATE TABLE "CsrdOwnGhg" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cog'::text),
    "reportingYear" INTEGER NOT NULL,
    "scope1Total" DOUBLE PRECISION,
    "scope1Sources" JSONB,
    "scope1Method" TEXT,
    "scope2LocationBased" DOUBLE PRECISION,
    "scope2MarketBased" DOUBLE PRECISION,
    "scope2Sources" JSONB,
    "scope2Method" TEXT,
    "reductionTargetPct" DOUBLE PRECISION,
    "reductionTargetYear" INTEGER,
    "baselineYear" INTEGER,
    "baselineEmissions" DOUBLE PRECISION,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifierName" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "methodologyNotes" TEXT,
    "exclusionNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "CsrdOwnGhg_pkey" PRIMARY KEY ("id")
);

-- CreateTable Product
CREATE TABLE "Product" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('prd'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "version" TEXT,
    "craClass" "CraProductClass" NOT NULL DEFAULT 'default_class',
    "status" "ProductStatus" NOT NULL DEFAULT 'draft',
    "supportPeriodYears" INTEGER NOT NULL DEFAULT 5,
    "conformityStatus" "ProductConformityStatus" NOT NULL DEFAULT 'not_started',
    "ceMarkingApplied" BOOLEAN NOT NULL DEFAULT false,
    "securityContactEmail" TEXT,
    "securityContactUrl" TEXT,
    "releaseDate" TIMESTAMP(3),
    "endOfSupportDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable Sbom
CREATE TABLE "Sbom" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sbom'::text),
    "format" "SbomFormat" NOT NULL DEFAULT 'cyclonedx',
    "formatVersion" TEXT,
    "generatedBy" TEXT,
    "componentCount" INTEGER NOT NULL DEFAULT 0,
    "s3Key" TEXT,
    "rawData" JSONB,
    "generatedAt" TIMESTAMP(3),
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "Sbom_pkey" PRIMARY KEY ("id")
);

-- CreateTable ProductVulnerability
CREATE TABLE "ProductVulnerability" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('pvl'::text),
    "cveId" TEXT,
    "osvId" TEXT,
    "packageName" TEXT,
    "packageVersion" TEXT,
    "title" TEXT,
    "description" TEXT,
    "severity" "VulnSeverity" NOT NULL DEFAULT 'unknown',
    "cvssScore" DOUBLE PRECISION,
    "cvssVector" TEXT,
    "status" "VulnStatus" NOT NULL DEFAULT 'open',
    "vexStatus" "VexStatus",
    "reportedToEnisa" BOOLEAN NOT NULL DEFAULT false,
    "enisaReportedAt" TIMESTAMP(3),
    "enisaReferenceNumber" TEXT,
    "fixedInVersion" TEXT,
    "patchAvailable" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "discoveredAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "ProductVulnerability_pkey" PRIMARY KEY ("id")
);

-- CreateTable SecurityUpdate
CREATE TABLE "SecurityUpdate" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('sup'::text),
    "version" TEXT NOT NULL,
    "releaseDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "cveIds" TEXT[],
    "isEmergency" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    CONSTRAINT "SecurityUpdate_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX "CsrdDisclosure_organizationId_idx" ON "CsrdDisclosure"("organizationId");
CREATE INDEX "CsrdDisclosure_esrsStandard_idx" ON "CsrdDisclosure"("esrsStandard");
CREATE INDEX "CsrdDisclosure_status_idx" ON "CsrdDisclosure"("status");
CREATE UNIQUE INDEX "CsrdDisclosure_organizationId_esrsStandard_disclosureRef_re_key" ON "CsrdDisclosure"("organizationId", "esrsStandard", "disclosureRef", "reportingYear");
CREATE INDEX "CsrdGovernance_organizationId_idx" ON "CsrdGovernance"("organizationId");
CREATE UNIQUE INDEX "CsrdGovernance_organizationId_reportingYear_key" ON "CsrdGovernance"("organizationId", "reportingYear");
CREATE INDEX "CsrdOwnGhg_organizationId_idx" ON "CsrdOwnGhg"("organizationId");
CREATE UNIQUE INDEX "CsrdOwnGhg_organizationId_reportingYear_key" ON "CsrdOwnGhg"("organizationId", "reportingYear");
CREATE INDEX "Product_organizationId_idx" ON "Product"("organizationId");
CREATE INDEX "Product_craClass_idx" ON "Product"("craClass");
CREATE INDEX "Product_status_idx" ON "Product"("status");
CREATE INDEX "Sbom_productId_idx" ON "Sbom"("productId");
CREATE INDEX "Sbom_organizationId_idx" ON "Sbom"("organizationId");
CREATE INDEX "ProductVulnerability_productId_idx" ON "ProductVulnerability"("productId");
CREATE INDEX "ProductVulnerability_organizationId_idx" ON "ProductVulnerability"("organizationId");
CREATE INDEX "ProductVulnerability_severity_idx" ON "ProductVulnerability"("severity");
CREATE INDEX "ProductVulnerability_status_idx" ON "ProductVulnerability"("status");
CREATE INDEX "SecurityUpdate_productId_idx" ON "SecurityUpdate"("productId");
CREATE INDEX "SecurityUpdate_organizationId_idx" ON "SecurityUpdate"("organizationId");

-- ForeignKeys
ALTER TABLE "CsrdDisclosure" ADD CONSTRAINT "CsrdDisclosure_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CsrdGovernance" ADD CONSTRAINT "CsrdGovernance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CsrdOwnGhg" ADD CONSTRAINT "CsrdOwnGhg_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ICTIncident" ADD CONSTRAINT "ICTIncident_relatedProductId_fkey" FOREIGN KEY ("relatedProductId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Sbom" ADD CONSTRAINT "Sbom_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Sbom" ADD CONSTRAINT "Sbom_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVulnerability" ADD CONSTRAINT "ProductVulnerability_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVulnerability" ADD CONSTRAINT "ProductVulnerability_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SecurityUpdate" ADD CONSTRAINT "SecurityUpdate_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SecurityUpdate" ADD CONSTRAINT "SecurityUpdate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
