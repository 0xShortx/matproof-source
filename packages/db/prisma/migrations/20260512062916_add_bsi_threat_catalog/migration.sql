-- CreateTable
CREATE TABLE "bsi_threat_catalog" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title_de" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "description_de" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "cia" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bsi_threat_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_RiskBsiThreats" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_RiskBsiThreats_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "bsi_threat_catalog_code_key" ON "bsi_threat_catalog"("code");

-- CreateIndex
CREATE INDEX "_RiskBsiThreats_B_index" ON "_RiskBsiThreats"("B");

-- AddForeignKey
ALTER TABLE "_RiskBsiThreats" ADD CONSTRAINT "_RiskBsiThreats_A_fkey" FOREIGN KEY ("A") REFERENCES "bsi_threat_catalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RiskBsiThreats" ADD CONSTRAINT "_RiskBsiThreats_B_fkey" FOREIGN KEY ("B") REFERENCES "Risk"("id") ON DELETE CASCADE ON UPDATE CASCADE;
