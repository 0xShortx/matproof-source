-- Add new FindingType enum values for EU frameworks
ALTER TYPE "FindingType" ADD VALUE IF NOT EXISTS 'dora';
ALTER TYPE "FindingType" ADD VALUE IF NOT EXISTS 'gdpr';
ALTER TYPE "FindingType" ADD VALUE IF NOT EXISTS 'hipaa';
ALTER TYPE "FindingType" ADD VALUE IF NOT EXISTS 'pci_dss';
ALTER TYPE "FindingType" ADD VALUE IF NOT EXISTS 'nis2';
