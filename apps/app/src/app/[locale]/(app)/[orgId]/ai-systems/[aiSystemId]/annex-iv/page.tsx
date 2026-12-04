import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/server-api-client';
import { AnnexIvActions } from './components/AnnexIvActions';
import { AnnexIvGenerateButton } from './components/AnnexIvGenerateButton';
import { GeneralDescriptionSection } from './components/editing/GeneralDescriptionSection';
import { DetailedDescriptionSection } from './components/editing/DetailedDescriptionSection';
import { MonitoringControllingSection } from './components/editing/MonitoringControllingSection';
import { PerformanceLimitationsSection } from './components/editing/PerformanceLimitationsSection';
import { RiskManagementSection } from './components/editing/RiskManagementSection';
import { ChangesMadeSection } from './components/editing/ChangesMadeSection';
import { StandardsAppliedSection } from './components/editing/StandardsAppliedSection';
import { EuDeclarationSection } from './components/editing/EuDeclarationSection';
import { PostMarketMonitoringSection } from './components/editing/PostMarketMonitoringSection';
import { FreshnessPanel } from './components/FreshnessPanel';
import { SealedVersions, type SealedVersion } from './components/SealedVersions';
import {
  ConnectorSettings,
  type ConnectorConfig,
} from './components/ConnectorSettings';

type AnnexIvStatus = 'draft' | 'in_review' | 'complete' | 'needs_update' | 'archived';

interface AnnexIvDetail {
  id: string;
  aiSystemId: string;
  organizationId: string;
  version: number;
  status: AnnexIvStatus;
  generalDescription: Record<string, any> | null;
  detailedDescription: Record<string, any> | null;
  monitoringControlling: Record<string, any> | null;
  performanceLimitations: Record<string, any> | null;
  riskManagement: Record<string, any> | null;
  changesMade: Record<string, any> | null;
  standardsApplied: Record<string, any> | null;
  euDeclaration: Record<string, any> | null;
  postMarketMonitoring: Record<string, any> | null;
  llmDraft: Record<string, any> | null;
  llmDraftedAt: string | null;
  llmConfidence: number | null;
  triggerRunId: string | null;
  updatedAt: string;
}

export default async function AnnexIvPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}) {
  const { orgId, aiSystemId } = await props.params;
  const t = await getTranslations('aiSystems.annexIv');

  const [aiSystemRes, annexIvRes, versionsRes, connectorsRes] = await Promise.all([
    serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId),
    serverApi.get(`/v1/ai-systems/${aiSystemId}/annex-iv`, orgId),
    serverApi.get(`/v1/ai-systems/${aiSystemId}/annex-iv/versions`, orgId),
    serverApi.get(`/v1/ai-systems/${aiSystemId}/annex-iv/connector-configs`, orgId),
  ]);

  if (!aiSystemRes.data || !annexIvRes.data) notFound();
  const aiSystem = aiSystemRes.data as { id: string; name: string };
  const doc = annexIvRes.data as AnnexIvDetail;

  const versions = (versionsRes.data ?? []) as SealedVersion[];
  const connectors = (connectorsRes.data ?? []) as ConnectorConfig[];
  const locked = doc.status === 'complete' || doc.status === 'archived';
  const hasDraft = !!doc.llmDraftedAt;

  // Count populated sections (any non-null section column with at least
  // one key set).
  const sectionsFilled = (
    [
      doc.generalDescription,
      doc.detailedDescription,
      doc.monitoringControlling,
      doc.performanceLimitations,
      doc.riskManagement,
      doc.changesMade,
      doc.standardsApplied,
      doc.euDeclaration,
      doc.postMarketMonitoring,
    ] as Array<Record<string, any> | null>
  ).filter((s) => s && Object.keys(s).length > 0).length;

  // §8 EuDeclaration gate: only unlock once §1-§7 are populated.
  const prereqSections = [
    doc.generalDescription,
    doc.detailedDescription,
    doc.monitoringControlling,
    doc.performanceLimitations,
    doc.riskManagement,
    doc.changesMade,
    doc.standardsApplied,
  ];
  const prerequisitesMet = prereqSections.every(
    (s) => s && Object.keys(s).length > 0,
  );

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        description={`${aiSystem.name} — ${t('subtitle')}`}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/${orgId}/ai-systems/${aiSystemId}`}
              className="text-sm text-muted-foreground hover:underline"
            >
              ← {t('backToAiSystem')}
            </Link>
          </div>
        }
      />

      <div className="space-y-6">
        <section className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${annexIvStatusBadge(doc.status)}`}
            >
              {t(`status.${doc.status}`)}
            </span>
            <span className="text-xs text-muted-foreground">
              {t('versionMeta', {
                version: doc.version,
                date: new Date(doc.updatedAt).toLocaleDateString(),
              })}
            </span>
            <span className="text-xs text-muted-foreground">
              {t('sectionsComplete', { done: sectionsFilled, total: 9 })}
            </span>
            {doc.llmDraftedAt && (
              <span className="text-xs text-muted-foreground">
                {t('lastDrafted', {
                  date: new Date(doc.llmDraftedAt).toLocaleString(),
                })}
                {doc.llmConfidence != null &&
                  ` · ${t('confidence', { value: doc.llmConfidence.toFixed(2) })}`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!locked && (
              <AnnexIvGenerateButton
                orgId={orgId}
                aiSystemId={aiSystemId}
                regenerate={hasDraft}
                initialRunId={doc.triggerRunId}
              />
            )}
            <AnnexIvActions orgId={orgId} aiSystemId={aiSystemId} locked={locked} />
          </div>
        </section>

        <FreshnessPanel orgId={orgId} aiSystemId={aiSystemId} />

        <SealedVersions
          orgId={orgId}
          aiSystemId={aiSystemId}
          versions={versions}
          canSeal={doc.status !== 'archived'}
        />

        <ConnectorSettings
          orgId={orgId}
          aiSystemId={aiSystemId}
          configs={connectors}
        />

        {hasDraft && (
          <p className="rounded-md border border-warning/30 bg-warning/5 px-4 py-2 text-xs text-warning-foreground">
            ⚠ {t('draftNotice')}
          </p>
        )}

        <GeneralDescriptionSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.generalDescription as any}
        />
        <DetailedDescriptionSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.detailedDescription as any}
        />
        <MonitoringControllingSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.monitoringControlling as any}
        />
        <PerformanceLimitationsSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.performanceLimitations as any}
        />
        <RiskManagementSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.riskManagement as any}
        />
        <ChangesMadeSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.changesMade as any}
        />
        <StandardsAppliedSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.standardsApplied as any}
        />
        <EuDeclarationSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.euDeclaration as any}
          prerequisitesMet={prerequisitesMet}
        />
        <PostMarketMonitoringSection
          orgId={orgId}
          aiSystemId={aiSystemId}
          locked={locked}
          value={doc.postMarketMonitoring as any}
        />

        {Array.isArray(doc.llmDraft?.citations) &&
          doc.llmDraft.citations.length > 0 && (
            <section className="rounded-lg border p-6">
              <h3 className="mb-4 text-base font-semibold">{t('citations')}</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {(
                  doc.llmDraft.citations as Array<{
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

function annexIvStatusBadge(status: AnnexIvStatus): string {
  switch (status) {
    case 'complete':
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
  params: Promise<{ orgId: string; aiSystemId: string }>;
}): Promise<Metadata> {
  const { orgId, aiSystemId } = await props.params;
  const res = await serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId);
  const sys = res.data as { name?: string } | null;
  return {
    title: sys?.name ? `Annex IV — ${sys.name}` : 'Annex IV',
  };
}
