import { Badge, PageHeader, PageLayout } from '@matproof/ui';
import type { BadgeProps } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { serverApi } from '@/lib/server-api-client';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ClassificationWizard } from './components/ClassificationWizard';
import { ComplianceChecklist } from './components/ComplianceChecklist';
import { ConformityChecklistStatusBadge } from './components/ConformityChecklistStatusBadge';
import { AiConformitySteps } from './components/AiConformitySteps';
import { AiSystemDetails } from './components/AiSystemDetails';
import { TripwireBanner } from './components/TripwireBanner';
import { EditAiSystemSheet } from './components/EditAiSystemSheet';

export default async function AiSystemDetailPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}) {
  const { orgId, aiSystemId } = await props.params;
  const t = await getTranslations('aiSystems');
  const tc = await getTranslations('aiSystems.changes');
  const ta = await getTranslations('aiSystems.annexIv');
  const tg = await getTranslations('aiSystems.gpai');
  const tPmm = await getTranslations('aiSystems.postMarketMonitoring');
  const format = await getFormatter();

  const [systemRes, complianceRes] = await Promise.all([
    serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId),
    serverApi.get(`/v1/ai-systems/${aiSystemId}/compliance`, orgId),
  ]);

  if (!systemRes.data) {
    notFound();
  }

  const system = systemRes.data as any;
  const compliance = complianceRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={system.name}
        description={system.description || undefined}
        actions={<EditAiSystemSheet orgId={orgId} system={system} />}
      />

      {/* Renders only when an unreviewed substantial modification exists, so
          its presence is itself the signal. */}
      <TripwireBanner orgId={orgId} aiSystemId={aiSystemId} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main content - 2 cols */}
        <div className="space-y-6 lg:col-span-2">
          {/* Overview Section */}
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">{t('overview')}</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">{t('provider')}:</span>
                <p className="font-medium">{system.provider || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('providerType')}:</span>
                <p className="font-medium">
                  {system.providerType
                    ? t(`providerTypes.${PROVIDER_TYPE_KEY[system.providerType as keyof typeof PROVIDER_TYPE_KEY]}` as any)
                    : '-'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('purpose')}:</span>
                <p className="font-medium">{system.purpose || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('version')}:</span>
                <p className="font-medium">{system.version || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('status')}:</span>
                <p className="font-medium">
                  {system.status ? (
                    <Badge variant={getAiSystemStatusVariant(system.status)}>
                      {t(`aiSystemStatus.${system.status}` as any)}
                    </Badge>
                  ) : (
                    '-'
                  )}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('deployedAt')}:</span>
                <p className="font-medium">
                  {system.deployedAt
                    ? format.dateTime(new Date(system.deployedAt), {
                        dateStyle: 'medium',
                      })
                    : '-'}
                </p>
              </div>
            </div>
          </section>

          {/* Classification Section */}
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">{t('classificationHeading')}</h3>
            {system.riskCategory === 'not_classified' ? (
              <ClassificationWizard aiSystemId={aiSystemId} orgId={orgId} />
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">{t('riskCategory')}:</span>
                  <Badge variant={getRiskCategoryVariant(system.riskCategory)}>
                    {t(`riskCategories.${system.riskCategory}` as any)}
                  </Badge>
                </div>
                {system.annexIiiCategory && (
                  <div>
                    <span className="text-muted-foreground">{t('annexIiiCategory')}:</span>{' '}
                    <span className="font-medium">
                      {t(`annexIiiCategories.${system.annexIiiCategory}` as any)}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground">{t('lastAssessed')}:</span>{' '}
                  <span className="font-medium">
                    {system.lastAssessedAt
                      ? format.dateTime(new Date(system.lastAssessedAt), {
                          dateStyle: 'medium',
                        })
                      : '-'}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* FRIA — Art. 27 (only for high-risk systems) */}
          {system.riskCategory === 'high_risk' && (
            <section className="rounded-lg border p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold">
                    Fundamental Rights Impact Assessment
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    EU AI Act — Article 27. Required before first use of a
                    high-risk system, and on substantial modification / periodic
                    review.
                  </p>
                </div>
                <Link
                  href={`/${orgId}/ai-systems/${aiSystemId}/fria`}
                  className="inline-flex shrink-0 items-center rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
                >
                  {t('fria.manageFrias')} →
                </Link>
              </div>
            </section>
          )}

          {/* Annex IV technical file. The page existed but nothing linked to
              it, so it was reachable only by typing the URL. */}
          <section className="rounded-lg border p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-base font-semibold">{ta('title')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {ta('cardDescription')}
                </p>
              </div>
              <Link
                href={`/${orgId}/ai-systems/${aiSystemId}/annex-iv`}
                className="inline-flex shrink-0 items-center rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                {ta('openFile')} →
              </Link>
            </div>
          </section>

          {/* Change ledger — always reachable. The tripwire banner only shows
              when something needs attention, so without this the ledger would
              be unreachable in the normal (all-reviewed) state. */}
          <section className="rounded-lg border p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-base font-semibold">{tc('title')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {tc('cardDescription')}
                </p>
              </div>
              <Link
                href={`/${orgId}/ai-systems/${aiSystemId}/changes`}
                className="inline-flex shrink-0 items-center rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                {tc('viewLedger')} →
              </Link>
            </div>
          </section>

          {/* GPAI status unknown — the model was not in our foundation-model
              catalog, so classification could not answer. Rendered explicitly
              because `null` and `false` look identical to a JSX guard, and an
              unanswered question must not read as "no obligations". */}
          {system.isGpaiModel === null && (
            <section className="rounded-lg border border-warning/30 bg-warning/5 p-6">
              <h3 className="text-base font-semibold text-warning-foreground">
                {tg('unknownTitle')}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {tg('unknownBody')}
              </p>
            </section>
          )}

          {/* GPAI Model Information (P4) */}
          {system.isGpaiModel && (
            <section className="rounded-lg border border-primary/30 bg-primary/5 p-6">
              <div className="mb-4 flex items-center gap-2">
                <h3 className="text-base font-semibold">GPAI Model Obligations</h3>
                {system.gpaiHasSystemicRisk && (
                  <span className="inline-flex items-center rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-medium text-destructive font-semibold">
                    Systemic Risk
                  </span>
                )}
              </div>
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  This AI system uses a General-Purpose AI model subject to Chapter V obligations
                  (Art. 51-55).
                  {system.gpaiHasSystemicRisk &&
                    ' The model has been classified as having systemic risk, requiring additional obligations under Art. 55.'}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border bg-background p-3">
                    <span className="text-xs text-muted-foreground">Est. Compute</span>
                    <p className="font-medium">{system.gpaiEstimatedFlops || 'Unknown'}</p>
                  </div>
                  <div className="rounded-md border bg-background p-3">
                    <span className="text-xs text-muted-foreground">Copyright Policy</span>
                    <p className="font-medium">{system.gpaiCopyrightPolicy ? 'Documented' : 'Not documented'}</p>
                  </div>
                </div>
                <div className="mt-2 space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Required Compliance (Art. 53)
                  </h4>
                  <ul className="space-y-1 text-sm">
                    {[
                      { label: 'Technical documentation (Annex XI)', field: 'technicalDocStatus', done: system.technicalDocStatus === 'complete' },
                      { label: 'Downstream provider information (Annex XII)', field: null, done: false },
                      { label: 'Copyright compliance policy', field: 'gpaiCopyrightPolicy', done: system.gpaiCopyrightPolicy },
                      { label: 'Training data content summary (public)', field: 'gpaiTrainingDataSummary', done: !!system.gpaiTrainingDataSummary },
                    ].map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-xs ${item.done ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                          {item.done ? '✓' : '○'}
                        </span>
                        <span className={item.done ? 'text-muted-foreground line-through' : ''}>{item.label}</span>
                      </li>
                    ))}
                  </ul>
                  {system.gpaiHasSystemicRisk && (
                    <>
                      <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Systemic Risk Obligations (Art. 55)
                      </h4>
                      <ul className="space-y-1 text-sm">
                        {[
                          'Model evaluation & adversarial testing (red-teaming)',
                          'Systemic risk assessment & mitigation at Union level',
                          'Serious incident tracking & reporting to AI Office',
                          'Adequate cybersecurity for model & infrastructure',
                        ].map((item) => (
                          <li key={item} className="flex items-center gap-2">
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">○</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Post-Market Monitoring (P5) */}
          {system.postMarketMonitoringEnabled && (
            <section className="rounded-lg border p-6">
              <h3 className="mb-4 text-base font-semibold">{tPmm('heading')}</h3>
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-muted-foreground">{tPmm('status')}:</span>
                    <p className="font-medium">
                      {system.postMarketMonitoringPlan ? (
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            (system.postMarketMonitoringPlan as any).health === 'good'
                              ? 'text-primary'
                              : (system.postMarketMonitoringPlan as any).health === 'critical'
                                ? 'text-destructive'
                                : 'text-warning-foreground'
                          }`}
                        >
                          {(system.postMarketMonitoringPlan as any).health === 'good'
                            ? '●'
                            : '▲'}
                          {' '}
                          {tPmm(
                            `health.${
                              (system.postMarketMonitoringPlan as any).health || 'pending'
                            }` as any,
                          )}
                        </span>
                      ) : (
                        tPmm('awaitingFirstReview')
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{tPmm('lastReview')}:</span>
                    <p className="font-medium">
                      {system.lastMonitoringReviewAt
                        ? format.dateTime(
                            new Date(system.lastMonitoringReviewAt),
                            { dateStyle: 'medium' },
                          )
                        : tPmm('notYetReviewed')}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{tPmm('nextReview')}:</span>
                    <p className="font-medium">
                      {system.nextMonitoringReviewAt
                        ? format.dateTime(
                            new Date(system.nextMonitoringReviewAt),
                            { dateStyle: 'medium' },
                          )
                        : tPmm('notScheduled')}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{tPmm('frequency')}:</span>
                    <p className="font-medium">{tPmm('quarterly')}</p>
                  </div>
                </div>
                {system.postMarketMonitoringPlan && (system.postMarketMonitoringPlan as any).actions?.length > 0 && (
                  <div className="mt-2 rounded-md border bg-muted/30 p-3">
                    <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {tPmm('actionsFromLastReview')}
                    </h4>
                    <ul className="space-y-1">
                      {((system.postMarketMonitoringPlan as any).actions as string[]).map((action: string, i: number) => (
                        <li key={i} className="text-xs text-muted-foreground">• {action}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Compliance Checklist — prefer the AI-generated steps from
              conformity-checklist-task when present (system-specific +
              article-referenced). Fall back to the static 6-item
              checklist for systems that have not been AI-assessed yet
              (e.g. limited_risk / not_classified / pre-PR-179 rows). */}
          {compliance && (() => {
            const aiSteps = (() => {
              const raw = system.conformityAssessments?.[0]?.steps;
              if (!raw) return null;
              const parsed =
                typeof raw === 'string'
                  ? (() => {
                      try {
                        return JSON.parse(raw);
                      } catch {
                        return null;
                      }
                    })()
                  : raw;
              return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
            })();

            return (
              <section className="rounded-lg border p-6">
                <h3 className="mb-4 text-base font-semibold">{t('complianceChecklist')}</h3>
                {system.riskCategory === 'high_risk' &&
                  system.conformityAssessments?.[0] && (
                    <div className="mb-4">
                      <ConformityChecklistStatusBadge
                        orgId={orgId}
                        aiSystemId={aiSystemId}
                        initialRunId={
                          system.conformityAssessments[0].triggerRunId ?? null
                        }
                      />
                    </div>
                  )}
                {aiSteps && system.conformityAssessments?.[0]?.id ? (
                  <AiConformitySteps
                    orgId={orgId}
                    aiSystemId={aiSystemId}
                    assessmentId={system.conformityAssessments[0].id}
                    steps={aiSteps as any}
                  />
                ) : (
                  <ComplianceChecklist compliance={compliance} />
                )}
              </section>
            );
          })()}
        </div>

        {/* Sidebar - 1 col */}
        <div className="space-y-6">
          <AiSystemDetails system={system} />

          {/* Related Risks */}
          {system.risks && system.risks.length > 0 && (
            <section className="rounded-lg border p-4">
              <h4 className="mb-3 text-sm font-semibold">{t('relatedRisks')}</h4>
              <ul className="space-y-2">
                {system.risks.map((risk: any) => (
                  <li key={risk.id} className="text-sm">
                    <span className="font-medium">{risk.title}</span>
                    <span className="ml-2 text-xs text-muted-foreground capitalize">
                      {risk.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Related Incidents */}
          {system.incidents && system.incidents.length > 0 && (
            <section className="rounded-lg border p-4">
              <h4 className="mb-3 text-sm font-semibold">{t('relatedIncidents')}</h4>
              <ul className="space-y-2">
                {system.incidents.map((incident: any) => (
                  <li key={incident.id} className="text-sm">
                    <span className="font-medium">{incident.title}</span>
                    <span className="ml-2 text-xs text-muted-foreground capitalize">
                      {incident.severity}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </PageLayout>
  );
}

// AiSystemProviderType is snake_case in the DB; providerTypes i18n keys are
// camelCase (set when the CreateAiSystemSheet was built). Map between them.
const PROVIDER_TYPE_KEY = {
  in_house: 'inHouse',
  third_party: 'thirdParty',
  open_source: 'openSource',
  modified_third_party: 'modifiedThirdParty',
} as const;

function getRiskCategoryVariant(category: string): BadgeProps['variant'] {
  switch (category) {
    case 'prohibited':
    case 'high_risk':
      return 'destructive';
    case 'limited_risk':
      return 'warning';
    case 'minimal_risk':
      return 'success';
    default:
      return 'outline';
  }
}

function getAiSystemStatusVariant(status: string): BadgeProps['variant'] {
  switch (status) {
    case 'active':
      return 'success';
    case 'in_review':
      return 'warning';
    case 'suspended':
      return 'destructive';
    case 'draft':
    case 'retired':
    default:
      return 'outline';
  }
}

export async function generateMetadata(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}): Promise<Metadata> {
  const { orgId, aiSystemId } = await props.params;
  const res = await serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId);
  const system = res.data as any;
  return {
    title: system?.name || 'AI System',
  };
}
