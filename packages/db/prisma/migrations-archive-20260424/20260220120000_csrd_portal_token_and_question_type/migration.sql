-- AlterTable: Add supplierAccessToken to CsrdVendorQuestionnaire
ALTER TABLE "CsrdVendorQuestionnaire" ADD COLUMN "supplierAccessToken" TEXT;

-- CreateIndex: Unique constraint on supplierAccessToken
CREATE UNIQUE INDEX "CsrdVendorQuestionnaire_supplierAccessToken_key" ON "CsrdVendorQuestionnaire"("supplierAccessToken");

-- AlterTable: Add questionType and answerOptions to CsrdQuestionnaireResponse
ALTER TABLE "CsrdQuestionnaireResponse" ADD COLUMN "questionType" TEXT NOT NULL DEFAULT 'text';
ALTER TABLE "CsrdQuestionnaireResponse" ADD COLUMN "answerOptions" TEXT[] DEFAULT ARRAY[]::TEXT[];
