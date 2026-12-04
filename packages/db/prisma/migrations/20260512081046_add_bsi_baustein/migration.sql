-- CreateTable
CREATE TABLE "bsi_baustein" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title_de" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "description_de" TEXT NOT NULL,
    "layer" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "anforderungen_basis" TEXT[],
    "anforderungen_standard" TEXT[],
    "anforderungen_hoch" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bsi_baustein_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bsi_baustein_code_key" ON "bsi_baustein"("code");

-- CreateIndex
CREATE INDEX "bsi_baustein_layer_idx" ON "bsi_baustein"("layer");

-- CreateIndex
CREATE INDEX "bsi_baustein_scope_idx" ON "bsi_baustein"("scope");
