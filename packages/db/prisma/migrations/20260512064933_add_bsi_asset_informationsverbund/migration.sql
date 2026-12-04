-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('BUSINESS_PROCESS', 'APPLICATION', 'IT_SYSTEM', 'INFORMATION', 'ROOM', 'PERSONNEL', 'COMMUNICATION', 'OTHER');

-- CreateEnum
CREATE TYPE "SchutzbedarfLevel" AS ENUM ('normal', 'hoch', 'sehr_hoch');

-- CreateEnum
CREATE TYPE "SchutzbedarfDerivation" AS ENUM ('maximum', 'verteilung', 'kumulation', 'keine');

-- CreateTable
CREATE TABLE "assets" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ast'::text),
    "organization_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "AssetType" NOT NULL DEFAULT 'BUSINESS_PROCESS',
    "parent_id" TEXT,
    "information_domain_id" TEXT,
    "confidentiality_rating" "SchutzbedarfLevel" NOT NULL DEFAULT 'normal',
    "integrity_rating" "SchutzbedarfLevel" NOT NULL DEFAULT 'normal',
    "availability_rating" "SchutzbedarfLevel" NOT NULL DEFAULT 'normal',
    "confidentiality_justification" TEXT,
    "integrity_justification" TEXT,
    "availability_justification" TEXT,
    "confidentiality_derivation" "SchutzbedarfDerivation" NOT NULL DEFAULT 'keine',
    "integrity_derivation" "SchutzbedarfDerivation" NOT NULL DEFAULT 'keine',
    "availability_derivation" "SchutzbedarfDerivation" NOT NULL DEFAULT 'keine',
    "schadenskategorien" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "information_domains" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('inv'::text),
    "organization_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "information_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_AssetDependencies" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_AssetDependencies_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "assets_organization_id_idx" ON "assets"("organization_id");

-- CreateIndex
CREATE INDEX "assets_type_idx" ON "assets"("type");

-- CreateIndex
CREATE INDEX "assets_parent_id_idx" ON "assets"("parent_id");

-- CreateIndex
CREATE INDEX "assets_information_domain_id_idx" ON "assets"("information_domain_id");

-- CreateIndex
CREATE UNIQUE INDEX "assets_organization_id_code_key" ON "assets"("organization_id", "code");

-- CreateIndex
CREATE INDEX "information_domains_organization_id_idx" ON "information_domains"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "information_domains_organization_id_code_key" ON "information_domains"("organization_id", "code");

-- CreateIndex
CREATE INDEX "_AssetDependencies_B_index" ON "_AssetDependencies"("B");

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_information_domain_id_fkey" FOREIGN KEY ("information_domain_id") REFERENCES "information_domains"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "information_domains" ADD CONSTRAINT "information_domains_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AssetDependencies" ADD CONSTRAINT "_AssetDependencies_A_fkey" FOREIGN KEY ("A") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AssetDependencies" ADD CONSTRAINT "_AssetDependencies_B_fkey" FOREIGN KEY ("B") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
