import type { Metadata } from 'next';
import { db } from '@db/server';
import { ContextTable } from './ContextTable';
import { CompleteProfileCard } from './components/CompleteProfileCard';
import { getContextEntries } from './data/getContextEntries';

export default async function ContextHubSettings({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{
    search: string;
    page: string;
    perPage: string;
  }>;
}) {
  const { orgId } = await params;
  const { search, page, perPage } = await searchParams;

  const entriesResult = await getContextEntries({
    orgId,
    search,
    page: Number(page) || 1,
    perPage: Number(perPage) || 50,
  });

  // "Complete your profile": questions self-serve onboarding no longer asks.
  const answered = await db.context.findMany({
    where: { organizationId: orgId },
    select: { question: true },
  });

  return (
    <>
      <CompleteProfileCard
        organizationId={orgId}
        answeredQuestions={answered.map((row) => row.question)}
      />
      <ContextTable entries={entriesResult.data} pageCount={entriesResult.pageCount} />
    </>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Context',
  };
}
