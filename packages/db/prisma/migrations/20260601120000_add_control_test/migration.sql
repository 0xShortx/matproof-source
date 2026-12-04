-- CreateEnum
CREATE TYPE "ControlTestType" AS ENUM ('design', 'operating_effectiveness');

-- CreateEnum
CREATE TYPE "ControlTestMethod" AS ENUM ('inquiry', 'observation', 'inspection', 'reperformance');

-- CreateEnum
CREATE TYPE "ControlTestSamplingMethod" AS ENUM ('random', 'judgmental', 'systematic', 'full_population');

-- CreateEnum
CREATE TYPE "ControlTestStatus" AS ENUM ('draft', 'in_progress', 'completed', 'reviewed');

-- CreateEnum
CREATE TYPE "ControlTestDesignConclusion" AS ENUM ('effective', 'deficient', 'not_tested');

-- CreateEnum
CREATE TYPE "ControlTestOperatingConclusion" AS ENUM ('effective', 'exception_noted', 'not_tested');

-- CreateEnum
CREATE TYPE "ControlTestSampleResult" AS ENUM ('pass', 'fail', 'not_applicable');

-- CreateTable
CREATE TABLE "ControlTest" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('ctt'::text),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "testType" "ControlTestType" NOT NULL,
    "method" "ControlTestMethod" NOT NULL,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "testDate" TIMESTAMP(3) NOT NULL,
    "populationSize" INTEGER,
    "sampleSize" INTEGER,
    "samplingMethod" "ControlTestSamplingMethod",
    "exceptionsCount" INTEGER NOT NULL DEFAULT 0,
    "designConclusion" "ControlTestDesignConclusion",
    "operatingConclusion" "ControlTestOperatingConclusion",
    "conclusion" TEXT,
    "status" "ControlTestStatus" NOT NULL DEFAULT 'draft',
    "controlId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "frameworkInstanceId" TEXT,
    "testerId" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ControlTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ControlTestSample" (
    "id" TEXT NOT NULL DEFAULT generate_prefixed_cuid('cts'::text),
    "controlTestId" TEXT NOT NULL,
    "sampleRef" TEXT NOT NULL,
    "result" "ControlTestSampleResult" NOT NULL,
    "note" TEXT,
    "evidenceLinkId" TEXT,
    "testedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ControlTestSample_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ControlTest_organizationId_controlId_idx" ON "ControlTest"("organizationId", "controlId");

-- CreateIndex
CREATE INDEX "ControlTest_controlId_status_idx" ON "ControlTest"("controlId", "status");

-- CreateIndex
CREATE INDEX "ControlTestSample_controlTestId_idx" ON "ControlTestSample"("controlTestId");

-- CreateIndex
CREATE UNIQUE INDEX "ControlTestSample_controlTestId_sampleRef_key" ON "ControlTestSample"("controlTestId", "sampleRef");

-- AddForeignKey
ALTER TABLE "ControlTest" ADD CONSTRAINT "ControlTest_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "Control"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlTest" ADD CONSTRAINT "ControlTest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlTest" ADD CONSTRAINT "ControlTest_frameworkInstanceId_fkey" FOREIGN KEY ("frameworkInstanceId") REFERENCES "FrameworkInstance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlTest" ADD CONSTRAINT "ControlTest_testerId_fkey" FOREIGN KEY ("testerId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlTest" ADD CONSTRAINT "ControlTest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ControlTestSample" ADD CONSTRAINT "ControlTestSample_controlTestId_fkey" FOREIGN KEY ("controlTestId") REFERENCES "ControlTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

