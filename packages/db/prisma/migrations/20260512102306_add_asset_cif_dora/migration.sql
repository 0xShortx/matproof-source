-- AlterTable
ALTER TABLE "assets" ADD COLUMN     "cif_justification" TEXT,
ADD COLUMN     "is_critical_or_important_function" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recovery_point_objective_minutes" INTEGER,
ADD COLUMN     "recovery_time_objective_minutes" INTEGER;
