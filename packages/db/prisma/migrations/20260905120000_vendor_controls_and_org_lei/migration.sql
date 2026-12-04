-- Vendor <-> Control, and the reporting entity's own LEI.
--
-- Written by hand rather than by `prisma migrate dev`: this repo's .env points
-- DIRECT_DATABASE_URL at the production Neon database, so `migrate dev` would
-- touch live customer data. Production changes go through this committed file
-- and the deploy workflow's `migrate deploy` step.

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN "leiCode" TEXT;

-- CreateTable
CREATE TABLE "_ControlToVendor" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ControlToVendor_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ControlToVendor_B_index" ON "_ControlToVendor"("B");

-- AddForeignKey
ALTER TABLE "_ControlToVendor" ADD CONSTRAINT "_ControlToVendor_A_fkey" FOREIGN KEY ("A") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ControlToVendor" ADD CONSTRAINT "_ControlToVendor_B_fkey" FOREIGN KEY ("B") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
