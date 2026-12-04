'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Badge } from '@matproof/ui/badge';
import {
  useDmaAssessment,
  useQuestionnaireSuggestions,
  useCsrdActions,
  type DmaAssessment,
} from '@/hooks/use-csrd';
import type { DmaStatus, EsrsVersion } from '@db';

// ─── ESRS topic definitions ───────────────────────────────────────────────────

const ESRS_TOPICS = [
  {
    key: 'E1',
    label: 'Climate Change',
    esrs: 'ESRS E1',
    icon: '🌡',
    desc: 'Climate change mitigation, adaptation, energy',
  },
  {
    key: 'E2',
    label: 'Pollution',
    esrs: 'ESRS E2',
    icon: '💨',
    desc: 'Pollution of air, water, soil, organisms',
  },
  {
    key: 'E3',
    label: 'Water & Marine',
    esrs: 'ESRS E3',
    icon: '💧',
    desc: 'Water consumption, marine resources',
  },
  {
    key: 'E4',
    label: 'Biodiversity',
    esrs: 'ESRS E4',
    icon: '🌿',
    desc: 'Biodiversity & ecosystems',
  },
  {
    key: 'E5',
    label: 'Circular Economy',
    esrs: 'ESRS E5',
    icon: '♻️',
    desc: 'Resource use, waste, circular economy',
  },
  {
    key: 'S1',
    label: 'Own Workforce',
    esrs: 'ESRS S1',
    icon: '👥',
    desc: 'Working conditions, social dialogue, equal treatment',
  },
  {
    key: 'S2',
    label: 'Value Chain Workers',
    esrs: 'ESRS S2',
    icon: '🔗',
    desc: 'Working conditions in supply chain',
  },
  {
    key: 'S3',
    label: 'Affected Communities',
    esrs: 'ESRS S3',
    icon: '🏘',
    desc: 'Impacts on communities around operations',
  },
  {
    key: 'S4',
    label: 'Consumers',
    esrs: 'ESRS S4',
    icon: '🛍',
    desc: 'Consumer & end-user safety, data privacy',
  },
  { key: 'G1', label: 'Business Conduct', esrs: 'ESRS G1', icon: '⚖️', desc: 'Anti-corruption, whistleblowing, political engagement' },
];

type MaterialityValue = 'material' | 'not_material' | 'not_assessed';

const MATERIALITY_OPTIONS: { value: MaterialityValue; label: string; color: string }[] = [
  { value: 'material', label: 'Material', color: 'bg-green-100 text-green-700 border-green-300' },
  { value: 'not_material', label: 'Not Material', color: 'bg-muted text-muted-foreground border-border' },
  { value: 'not_assessed', label: 'Not Assessed', color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
];

// ─── Component ────────────────────────────────────────────────────────────────

export function DmaAssessmentClient({
  orgId,
  reportingYear,
}: {
  orgId: string;
  reportingYear: number;
}) {
  const { data: dmaResponse, mutate } = useDmaAssessment(reportingYear, { organizationId: orgId });
  const dma = dmaResponse?.data;
  const { upsertDma } = useCsrdActions(orgId);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { data: suggestionsResponse } = useQuestionnaireSuggestions(
    showSuggestions ? reportingYear : null,
    { organizationId: orgId },
  );
  const suggestions = suggestionsResponse?.data?.suggestions ?? [];
  const [isPending, startTransition] = useTransition();

  // Local state mirrors DB
  const [topics, setTopics] = useState<Record<string, MaterialityValue>>(
    () => (dma?.topics as Record<string, MaterialityValue>) ?? {},
  );
  const [status, setStatus] = useState<DmaStatus>(dma?.status ?? 'not_started');
  const [methodologyNotes, setMethodologyNotes] = useState(dma?.methodologyNotes ?? '');
  const [stakeholderEngaged, setStakeholderEngaged] = useState(dma?.stakeholderEngaged ?? false);
  const [stakeholderNotes, setStakeholderNotes] = useState(dma?.stakeholderNotes ?? '');
  const [esrsVersion, setEsrsVersion] = useState<EsrsVersion>(
    dma?.esrsVersion ?? 'esrs_2022',
  );
  const [isInScope, setIsInScope] = useState<boolean | null>(dma?.isInScopeForCsrd ?? null);
  const [employeeCount, setEmployeeCount] = useState(dma?.employeeCount?.toString() ?? '');
  const [turnover, setTurnover] = useState(dma?.annualTurnoverEur?.toString() ?? '');
  const [assets, setAssets] = useState(dma?.totalAssetsEur?.toString() ?? '');

  const materialCount = Object.values(topics).filter((v) => v === 'material').length;

  const handleTopicChange = (key: string, value: MaterialityValue) => {
    setTopics((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    startTransition(async () => {
      try {
        const result = await upsertDma({
          reportingYear,
          status,
          topics,
          methodologyNotes: methodologyNotes || undefined,
          stakeholderEngaged,
          stakeholderNotes: stakeholderNotes || undefined,
          esrsVersion,
          isInScopeForCsrd: isInScope ?? undefined,
          employeeCount: employeeCount ? parseInt(employeeCount, 10) : undefined,
          annualTurnoverEur: turnover ? parseFloat(turnover) : undefined,
          totalAssetsEur: assets ? parseFloat(assets) : undefined,
        });
        await mutate();
        toast.success('DMA assessment saved.');
      } catch {
        toast.error('Failed to save DMA assessment.');
      }
    });
  };

  const materialTopics = ESRS_TOPICS.filter((t) => topics[t.key] === 'material');
  const notMaterialTopics = ESRS_TOPICS.filter((t) => topics[t.key] === 'not_material');

  return (
    <div className="space-y-6">
      {/* Header strip */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Badge variant="outline">FY{reportingYear}</Badge>
          <StatusBadge status={status} />
          <span className="text-sm text-muted-foreground">{materialCount} material topics</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as DmaStatus)}
            className="text-sm border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="stakeholder_review">Stakeholder Review</option>
            <option value="completed">Completed</option>
          </select>
          <button
            onClick={handleSave}
            disabled={isPending}
            className="rounded-md bg-primary text-primary-foreground px-4 py-1.5 text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {/* CSRD in-scope determination */}
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <h3 className="text-sm font-semibold">
          CSRD In-Scope Determination
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            (Omnibus I thresholds: &gt;1,000 employees + &gt;€450M turnover or &gt;€25M assets)
          </span>
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">In scope for CSRD?</label>
            <select
              value={isInScope === null ? '' : String(isInScope)}
              onChange={(e) =>
                setIsInScope(e.target.value === '' ? null : e.target.value === 'true')
              }
              className="w-full text-sm border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">Not determined</option>
              <option value="true">Yes — in scope</option>
              <option value="false">No — out of scope</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Employees</label>
            <input
              type="number"
              value={employeeCount}
              onChange={(e) => setEmployeeCount(e.target.value)}
              placeholder="e.g. 1200"
              className="w-full text-sm border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Turnover (EUR M)</label>
            <input
              type="number"
              value={turnover}
              onChange={(e) => setTurnover(e.target.value)}
              placeholder="e.g. 500000000"
              className="w-full text-sm border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Total Assets (EUR)</label>
            <input
              type="number"
              value={assets}
              onChange={(e) => setAssets(e.target.value)}
              placeholder="e.g. 30000000"
              className="w-full text-sm border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
        <div className="flex items-center gap-4 pt-1">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">ESRS Version</label>
            <select
              value={esrsVersion}
              onChange={(e) => setEsrsVersion(e.target.value as EsrsVersion)}
              className="text-sm border rounded-md px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="esrs_2022">ESRS 2022 (~1,073 data points)</option>
              <option value="esrs_2027_amended">ESRS 2027 Amended (~320 data points)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Topic materiality table */}
      <div className="rounded-lg border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b bg-muted/30">
          <h3 className="text-sm font-semibold">ESRS Topic Materiality Assessment</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Assess each topic across both dimensions: impact materiality (your effects on people/environment) and financial materiality (risks/opportunities for the business).
          </p>
        </div>
        <div className="divide-y">
          {ESRS_TOPICS.map((topic) => {
            const value = topics[topic.key] ?? 'not_assessed';
            return (
              <div
                key={topic.key}
                className={`px-4 py-3 flex items-center gap-4 transition-colors ${
                  value === 'material' ? 'bg-green-50/50 dark:bg-green-950/20' : ''
                }`}
              >
                <span className="text-lg w-6 shrink-0">{topic.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{topic.label}</span>
                    <span className="text-xs text-muted-foreground font-mono">{topic.esrs}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{topic.desc}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {MATERIALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => handleTopicChange(topic.key, opt.value)}
                      className={`text-xs rounded-full px-3 py-1 border transition-all ${
                        value === opt.value
                          ? opt.color + ' font-medium'
                          : 'bg-background text-muted-foreground border-border hover:border-primary'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Materiality matrix visualization */}
      {(materialTopics.length > 0 || notMaterialTopics.length > 0) && (
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <h3 className="text-sm font-semibold">Summary Matrix</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-green-50 dark:bg-green-950/20 p-3 border border-green-200 dark:border-green-900">
              <p className="text-xs font-medium text-green-700 dark:text-green-400 mb-2">
                Material ({materialTopics.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {materialTopics.map((t) => (
                  <span
                    key={t.key}
                    className="text-xs rounded bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300 px-2 py-0.5 font-mono"
                  >
                    {t.key}
                  </span>
                ))}
                {materialTopics.length === 0 && (
                  <span className="text-xs text-muted-foreground">None yet</span>
                )}
              </div>
            </div>
            <div className="rounded-lg bg-muted/50 p-3 border">
              <p className="text-xs font-medium text-muted-foreground mb-2">
                Not Material ({notMaterialTopics.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {notMaterialTopics.map((t) => (
                  <span
                    key={t.key}
                    className="text-xs rounded bg-muted text-muted-foreground px-2 py-0.5 font-mono"
                  >
                    {t.key}
                  </span>
                ))}
                {notMaterialTopics.length === 0 && (
                  <span className="text-xs text-muted-foreground">None yet</span>
                )}
              </div>
            </div>
          </div>
          {materialTopics.length > 0 && (
            <p className="text-xs text-muted-foreground">
              <strong>Recommended questionnaire type:</strong>{' '}
              {materialTopics.some((t) => t.key === 'E1')
                ? 'climate_specific (E1 material) + '
                : ''}
              {materialTopics.length >= 5
                ? 'full_due_diligence (5+ material topics)'
                : materialTopics.length >= 2
                ? 'vsme_basic or full_due_diligence'
                : 'tier1_screening'}
            </p>
          )}
        </div>
      )}

      {/* Methodology & stakeholder */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-4 space-y-2">
          <h3 className="text-sm font-semibold">Methodology Notes</h3>
          <p className="text-xs text-muted-foreground">Required by ESRS 1 § 53</p>
          <textarea
            value={methodologyNotes}
            onChange={(e) => setMethodologyNotes(e.target.value)}
            rows={4}
            placeholder="Describe the methodology used to identify material impacts, risks and opportunities…"
            className="w-full text-sm border rounded-md px-3 py-2 bg-background focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
        </div>
        <div className="rounded-lg border bg-card p-4 space-y-2">
          <h3 className="text-sm font-semibold">Stakeholder Engagement</h3>
          <p className="text-xs text-muted-foreground">Required by ESRS 1 § 74</p>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={stakeholderEngaged}
              onChange={(e) => setStakeholderEngaged(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
            <span className="text-sm">Stakeholder engagement completed</span>
          </label>
          <textarea
            value={stakeholderNotes}
            onChange={(e) => setStakeholderNotes(e.target.value)}
            rows={3}
            placeholder="Stakeholder groups consulted, process description, date…"
            className="w-full text-sm border rounded-md px-3 py-2 bg-background focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
        </div>
      </div>

      {/* Per-vendor questionnaire suggestions */}
      <div className="rounded-lg border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Questionnaire Suggestions per Vendor</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Auto-generated based on DMA materiality result
            </p>
          </div>
          <button
            onClick={() => setShowSuggestions((v) => !v)}
            className="text-xs rounded-md border px-3 py-1.5 bg-background hover:bg-muted transition-colors"
          >
            {showSuggestions ? 'Hide' : 'Show suggestions'}
          </button>
        </div>

        {showSuggestions && (
          <div className="space-y-0 divide-y divide-border">
            {suggestions.length === 0 && (
              <p className="text-xs text-muted-foreground py-3">
                No vendor ESG profiles found. Add vendors and create ESG profiles first.
              </p>
            )}
            {suggestions.map((s) => (
              <div key={s.vendorId} className="py-2.5 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{s.vendorName}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.reason}</p>
                </div>
                <span className="text-xs rounded-full bg-primary/10 text-primary px-2.5 py-0.5 font-medium shrink-0">
                  {s.suggestedType.replace(/_/g, ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Legal reference */}
      <p className="text-xs text-muted-foreground">
        Double Materiality Assessment as required by ESRS 1 §§ 43–99 (EU Delegated Act 2023/2772).
        Material topics determine which ESRS topic-specific standards apply and which disclosures
        must be included in the sustainability report. Assessment must be reviewed annually and
        subject to limited assurance (ISSA 5000) from FY2028 (delayed under Stop-the-Clock Directive).
      </p>
    </div>
  );
}

// ─── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: DmaStatus }) {
  const colors: Record<string, string> = {
    not_started: 'bg-muted text-muted-foreground',
    in_progress: 'bg-yellow-100 text-yellow-700',
    stakeholder_review: 'bg-blue-100 text-blue-700',
    completed: 'bg-green-100 text-green-700',
  };
  const labels: Record<string, string> = {
    not_started: 'Not Started',
    in_progress: 'In Progress',
    stakeholder_review: 'Stakeholder Review',
    completed: 'Completed',
  };
  return (
    <span className={`text-xs rounded-full px-2.5 py-0.5 font-medium ${colors[status] ?? 'bg-muted text-muted-foreground'}`}>
      {labels[status] ?? status}
    </span>
  );
}
