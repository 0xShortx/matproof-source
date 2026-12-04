-- Add policyLanguage + alsoGenerateEnglish for show-before-sell onboarding.
-- policyLanguage: primary language for generated policies/reports. Can differ
-- from UI `locale` (international team may use English UI but need German
-- docs for local legal). Supported: en, de, fr, es, nl, it.
-- alsoGenerateEnglish: when primary is not English, generates an English copy
-- in parallel (common B2B need: local-language policies for staff + English
-- copies for international auditors).
ALTER TABLE "Organization"
  ADD COLUMN "policyLanguage" TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN "alsoGenerateEnglish" BOOLEAN NOT NULL DEFAULT false;
