import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/server-api-client';
import { DraftScaffoldButton } from './components/DraftScaffoldButton';
import { StatusActions } from './components/StatusActions';
import { ExportPdfLink } from './components/ExportPdfLink';
import { SystemDescriptionSection } from './components/editing/SystemDescriptionSection';
import { AffectedPersonsSection } from './components/editing/AffectedPersonsSection';
import { RiskEvaluationSection } from './components/editing/RiskEvaluationSection';
import { HumanOversightSection } from './components/editing/HumanOversightSection';
import { RiskMitigationSection } from './components/editing/RiskMitigationSection';

interface FriaDetail {
  id: string;
  aiSystemId: string;
  status: 'draft' | 'in_review' | 'approved' | 'needs_update' | 'archived';
  reasonForAssessment: 'first_use' | 'substantial_modification' | 'periodic_review';
  approvedAt: string | null;
  llmDraftedAt: string | null;
  llmConfidence: number | null;
  triggerRunId: string | null;
  generationStartedAt: string | null;
  systemDescription: Record<string, any> | null;
  affectedPersons: Record<string, any> | null;
  riskEvaluation: Array<Record<string, any>> | null;
  humanOversightMeasures: Record<string, any> | null;
  riskMitigation: Record<string, any> | null;
  llmDraft: Record<string, any> | null;
  aiSystem: {
    id: string;
    name: string;
    riskCategory: string | null;
    annexIiiCategory: string | null;
    purpose: string | null;
    description: string | null;
  };
  approvedBy: {
    id: string;
    jobTitle: string | null;
    user: { name: string | null; email: string | null } | null;
  } | null;
}

export default async function FriaDetailPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string; friaId: string }>;
}) {
  const { orgId, aiSystemId, friaId } = await props.params;
  const t = await getTranslations('aiSystems.fria');

  const res = await serverApi.get(`/v1/fria/${friaId}`, orgId);
  if (!res.data) notFound();
  const fria = res.data as FriaDetail;

  const hasDraft = !!fria.llmDraftedAt;
  const locked = fria.status === 'approved' || fria.status === 'archived';

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        description={`${fria.aiSystem.name} — ${t(`reason.${fria.reasonForAssessment}`)}`}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/${orgId}/ai-systems/${aiSystemId}/fria`}
              className="text-sm text-muted-foreground hover:underline"
            >
              ← FRIAs
            </Link>
            <ExportPdfLink
              orgId={orgId}
              friaId={fria.id}
              aiSystemName={fria.aiSystem.name}
            />
          </div>
        }
      />

      <div className="space-y-6">
        <section className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${friaStatusBadge(fria.status)}`}
            >
              {t(`status.${fria.status}`)}
            </span>
            {fria.approvedAt && fria.approvedBy?.user?.name && (
              <span className="text-xs text-muted-foreground">
                {t('approvedBy', {
                  name: fria.approvedBy.user.name,
                  date: new Date(fria.approvedAt).toLocaleDateString(),
                })}
              </span>
            )}
            {fria.llmDraftedAt && (
              <span className="text-xs text-muted-foreground">
                {t('lastDrafted', {
                  date: new Date(fria.llmDraftedAt).toLocaleString(),
                })}
                {fria.llmConfidence != null &&
                  ` · ${t('confidence', { value: fria.llmConfidence.toFixed(2) })}`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!locked && (
              <DraftScaffoldButton
                orgId={orgId}
                friaId={fria.id}
                regenerate={hasDraft}
                initialRunId={fria.triggerRunId}
              />
            )}
            <StatusActions orgId={orgId} friaId={fria.id} status={fria.status} />
          </div>
        </section>

        {hasDraft && (
          <p className="rounded-md border border-warning/30 bg-warning/5 px-4 py-2 text-xs text-warning-foreground">
            ⚠ {t('draftNotice')}
          </p>
        )}

        <SystemDescriptionSection
          orgId={orgId}
          friaId={fria.id}
          locked={locked}
          value={fria.systemDescription as any}
        />

        <AffectedPersonsSection
          orgId={orgId}
          friaId={fria.id}
          locked={locked}
          value={fria.affectedPersons as any}
        />

        <RiskEvaluationSection
          orgId={orgId}
          friaId={fria.id}
          locked={locked}
          value={fria.riskEvaluation as any}
        />

        <HumanOversightSection
          orgId={orgId}
          friaId={fria.id}
          locked={locked}
          value={fria.humanOversightMeasures as any}
        />

        <RiskMitigationSection
          orgId={orgId}
          friaId={fria.id}
          locked={locked}
          value={fria.riskMitigation as any}
        />

        {Array.isArray(fria.llmDraft?.citations) &&
          fria.llmDraft.citations.length > 0 && (
            <section className="rounded-lg border p-6">
              <h3 className="mb-4 text-base font-semibold">{t('citations')}</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {(
                  fria.llmDraft.citations as Array<{
                    article: string;
                    relevance: string;
                  }>
                ).map((c, i) => (
                  <li key={i}>
                    <span className="font-medium text-foreground">{c.article}</span>:{' '}
                    {c.relevance}
                  </li>
                ))}
              </ul>
            </section>
          )}
      </div>
    </PageLayout>
  );
}

function friaStatusBadge(status: FriaDetail['status']): string {
  switch (status) {
    case 'approved':
      return 'bg-primary/10 text-primary';
    case 'in_review':
      return 'bg-warning/10 text-warning-foreground';
    case 'needs_update':
      return 'bg-destructive/10 text-destructive';
    case 'archived':
      return 'bg-muted text-muted-foreground line-through';
    case 'draft':
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export async function generateMetadata(props: {
  params: Promise<{ orgId: string; friaId: string }>;
}): Promise<Metadata> {
  const { orgId, friaId } = await props.params;
  const res = await serverApi.get(`/v1/fria/${friaId}`, orgId);
  const fria = res.data as { aiSystem?: { name?: string } } | null;
  return {
    title: fria?.aiSystem?.name ? `FRIA — ${fria.aiSystem.name}` : 'FRIA',
  };
}
