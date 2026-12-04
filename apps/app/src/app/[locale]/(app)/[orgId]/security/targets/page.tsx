import type { Metadata } from 'next';
import { requirePentestAccess } from '../lib/require-pentest';
import { TargetsClient } from './targets-client';

export default async function TargetsPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { locale, orgId } = await params;
  await requirePentestAccess(locale, orgId);
  return <TargetsClient orgId={orgId} />;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Targets' };
}
