import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { serverApi } from '@/lib/server-api-client';
import { ProgrammeDetailClient } from './components/ProgrammeDetailClient';
import type { ResilienceProgramme } from './components/ProgrammeDetailClient';

export default async function ResilienceProgrammeDetailPage(props: {
  params: Promise<{ orgId: string; frameworkInstanceId: string; programmeId: string }>;
}) {
  const { orgId, frameworkInstanceId, programmeId } = await props.params;

  const res = await serverApi.get(
    `/v1/resilience-testing-programmes/${programmeId}`,
    orgId,
  );
  if (res.status === 404 || !res.data) notFound();

  const programme = res.data as ResilienceProgramme;

  return (
    <PageLayout>
      <PageHeader
        title={`Resilience Testing Programme — ${new Date(programme.periodStart).getUTCFullYear()}`}
        description="DORA Art. 24–27 · digital operational resilience testing programme"
        actions={
          <Link
            href={`/${orgId}/frameworks/${frameworkInstanceId}/resilience-programme`}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← All programmes
          </Link>
        }
      />
      <ProgrammeDetailClient orgId={orgId} programme={programme} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Resilience Testing Programme' };
}
