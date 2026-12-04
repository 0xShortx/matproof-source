import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AddOnUpsell } from '@/components/add-on-upsell';
import { serverApi } from '@/lib/server-api-client';
import { ShadowAiInboxClient } from './components/ShadowAiInboxClient';
import type { ShadowAiSignal } from './components/ShadowAiInboxClient';

export default async function ShadowAiInboxPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;

  const res = await serverApi.get('/v1/shadow-ai/signals', orgId);

  if (res.status === 403) {
    return (
      <PageLayout>
        <PageHeader
          title="Shadow AI Discovery"
          description="See the AI tools your people actually use — before they become a compliance gap."
        />
        <AddOnUpsell
          title="Shadow AI Discovery"
          description="Find the AI tools your people actually use — from apps on managed devices and (soon) authorized AI SaaS — and sanction, prohibit, or register each into your AI System inventory. A premium add-on on top of the AI Systems registry."
        />
      </PageLayout>
    );
  }

  const signals = ((res.data as { data: ShadowAiSignal[] } | null)?.data) ?? [];

  return (
    <PageLayout>
      <PageHeader
        title="Shadow AI Discovery"
        description="AI tools discovered in use across your organization. Triage each into your AI System registry, or mark it prohibited / ignored."
        actions={
          <Link
            href={`/${orgId}/ai-systems`}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← AI Systems
          </Link>
        }
      />
      <ShadowAiInboxClient orgId={orgId} initialSignals={signals} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Shadow AI Discovery' };
}
