-- AddColumn: per-framework requirement display order (null sorts last)
ALTER TABLE "FrameworkEditorRequirement" ADD COLUMN "sortOrder" INTEGER;
