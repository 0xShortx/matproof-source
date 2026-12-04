-- Make the GPAI flags nullable so "unknown" is expressible.
--
-- They were Boolean NOT NULL DEFAULT false, which meant a system built on a
-- model absent from our foundation-model catalog was recorded as "not a GPAI
-- model" as a positive fact — hiding every Art. 51-55 obligation. NULL is the
-- honest answer for an unmatched model.
--
-- Existing rows are deliberately NOT migrated to NULL: an explicit false set by
-- a past classification may well have been correct, and rewriting it to
-- "unknown" would discard a real answer. Only new classifications of unmatched
-- models record NULL.
ALTER TABLE "AiSystem" ALTER COLUMN "isGpaiModel" DROP NOT NULL;
ALTER TABLE "AiSystem" ALTER COLUMN "isGpaiModel" DROP DEFAULT;
ALTER TABLE "AiSystem" ALTER COLUMN "gpaiHasSystemicRisk" DROP NOT NULL;
ALTER TABLE "AiSystem" ALTER COLUMN "gpaiHasSystemicRisk" DROP DEFAULT;
