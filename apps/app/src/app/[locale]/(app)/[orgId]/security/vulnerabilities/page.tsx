import type { Metadata } from 'next';
import { requirePentestAccess } from '../lib/require-pentest';
import { SecuritySectionStub } from '../components/SecuritySectionStub';

export default async function VulnerabilitiesPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { locale, orgId } = await params;
  await requirePentestAccess(locale, orgId);
  return (
    <SecuritySectionStub
      title="Vulnerabilities"
      description="Aggregated findings across all your tests and scenarios — one ranked view of open vulnerabilities, severity, and remediation status, instead of digging through individual scans."
    />
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Vulnerabilities' };
}
