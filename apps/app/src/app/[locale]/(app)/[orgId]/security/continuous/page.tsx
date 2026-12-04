import type { Metadata } from 'next';
import { requirePentestAccess } from '../lib/require-pentest';
import { SecuritySectionStub } from '../components/SecuritySectionStub';

export default async function ContinuousPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { locale, orgId } = await params;
  await requirePentestAccess(locale, orgId);
  return (
    <SecuritySectionStub
      title="Continuous"
      description="Scheduled, recurring scans for continuous resilience testing between point-in-time pentests — hourly, daily, weekly, or monthly cadence per target."
    />
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Continuous' };
}
