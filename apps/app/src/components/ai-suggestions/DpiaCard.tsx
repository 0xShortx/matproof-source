'use client';

import { useState } from 'react';

const RISK_COLORS: Record<string, string> = {
  high: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  medium: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  low: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
};

interface ProcessingActivity {
  name: string;
  purpose: string;
  legalBasis: string;
  legalBasisJustification: string;
  dataCategories: string[];
  dataSubjects: string[];
  specialCategories: boolean;
  retentionPeriod: string;
  riskLevel: string;
}

interface DpiaRisk {
  description: string;
  likelihood: string;
  severity: string;
  mitigationMeasures: string[];
}

interface DpiaSuggestion {
  dpiaRequired: boolean;
  dpiaRequiredReasoning: string;
  processingActivities: ProcessingActivity[];
  risks: DpiaRisk[];
  technicalMeasures: string[];
  organizationalMeasures: string[];
  dataSubjectRights: { right: string; implementation: string }[];
  thirdCountryTransfers: {
    destination: string;
    transferMechanism: string;
    additionalSafeguards: string[];
  }[];
  consultationRequired: boolean;
  consultationReasoning: string;
  overallRiskLevel: string;
  summary: string;
  generatedAt: string;
}

export function DpiaCard({
  suggestion,
}: {
  suggestion: DpiaSuggestion | null;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!suggestion) return null;

  // Guard against partial/legacy blobs (e.g. an interrupted AI generation that
  // persisted only some fields). Rendering one would throw on the first missing
  // field (overallRiskLevel.toUpperCase(), risks.length, …) and crash the whole
  // Overview via the error boundary — so treat an incomplete blob as absent.
  const s = suggestion as Partial<DpiaSuggestion>;
  if (
    typeof s.overallRiskLevel !== 'string' ||
    !Array.isArray(s.risks) ||
    !Array.isArray(s.processingActivities) ||
    typeof s.summary !== 'string'
  ) {
    return null;
  }

  const riskColor = RISK_COLORS[suggestion.overallRiskLevel] ?? RISK_COLORS.medium;

  return (
    <section className="rounded-lg border p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="h-5 w-5 text-blue-600 dark:text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
          <h3 className="text-base font-semibold">GDPR Data Protection Impact Assessment</h3>
        </div>
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${riskColor}`}>
          {suggestion.overallRiskLevel.toUpperCase()} RISK
        </span>
      </div>

      {/* DPIA Required badge */}
      <div className="mb-4 flex items-center gap-3">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${
            suggestion.dpiaRequired
              ? 'border-red-200 bg-red-100 text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-400'
              : 'border-green-200 bg-green-100 text-green-700 dark:border-green-800 dark:bg-green-900/30 dark:text-green-400'
          }`}
        >
          DPIA {suggestion.dpiaRequired ? 'Required' : 'Not Required'}
        </span>
        {suggestion.consultationRequired && (
          <span className="inline-flex items-center rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-700 dark:border-orange-800 dark:bg-orange-900/30 dark:text-orange-400">
            DPA Consultation Required
          </span>
        )}
      </div>

      <p className="mb-4 text-sm text-muted-foreground">{suggestion.summary}</p>

      {/* Summary stats */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-md bg-muted/50 p-3 text-center">
          <div className="text-lg font-bold text-foreground">
            {suggestion.processingActivities.length}
          </div>
          <div className="text-[11px] text-muted-foreground">Processing Activities</div>
        </div>
        <div className="rounded-md bg-muted/50 p-3 text-center">
          <div className="text-lg font-bold text-foreground">{suggestion.risks.length}</div>
          <div className="text-[11px] text-muted-foreground">Risks Identified</div>
        </div>
        <div className="rounded-md bg-muted/50 p-3 text-center">
          <div className="text-lg font-bold text-foreground">
            {suggestion.technicalMeasures.length}
          </div>
          <div className="text-[11px] text-muted-foreground">Technical Measures</div>
        </div>
        <div className="rounded-md bg-muted/50 p-3 text-center">
          <div className="text-lg font-bold text-foreground">
            {suggestion.thirdCountryTransfers.length}
          </div>
          <div className="text-[11px] text-muted-foreground">Third-Country Transfers</div>
        </div>
      </div>

      {/* Expandable details */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="mb-2 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
      >
        {expanded ? 'Show less' : 'Show full DPIA details'}
      </button>

      {expanded && (
        <div className="mt-4 space-y-6 border-t pt-4">
          {/* Processing Activities */}
          {suggestion.processingActivities.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">Processing Activities</h4>
              <div className="space-y-3">
                {suggestion.processingActivities.map((activity) => (
                  <div key={activity.name} className="rounded-md border p-3">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-sm font-medium">{activity.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${RISK_COLORS[activity.riskLevel] ?? ''}`}>
                        {activity.riskLevel}
                      </span>
                    </div>
                    <p className="mb-1 text-xs text-muted-foreground">{activity.purpose}</p>
                    <div className="flex flex-wrap gap-2 text-[10px]">
                      <span className="rounded bg-muted px-1.5 py-0.5">
                        Legal basis: {activity.legalBasis.replace(/_/g, ' ')}
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5">
                        Retention: {activity.retentionPeriod}
                      </span>
                      {activity.specialCategories && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          Special categories (Art. 9)
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Risks */}
          {suggestion.risks.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">Identified Risks</h4>
              <div className="space-y-2">
                {suggestion.risks.map((risk) => (
                  <div key={risk.description} className="rounded-md border p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${RISK_COLORS[risk.severity] ?? ''}`}>
                        {risk.severity} severity
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${RISK_COLORS[risk.likelihood] ?? ''}`}>
                        {risk.likelihood} likelihood
                      </span>
                    </div>
                    <p className="mb-1 text-xs text-muted-foreground">{risk.description}</p>
                    <ul className="list-inside list-disc text-[11px] text-muted-foreground">
                      {risk.mitigationMeasures.slice(0, 3).map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Measures */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h4 className="mb-1 text-sm font-semibold">Technical Measures</h4>
              <ul className="list-inside list-disc text-xs text-muted-foreground">
                {suggestion.technicalMeasures.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="mb-1 text-sm font-semibold">Organizational Measures</h4>
              <ul className="list-inside list-disc text-xs text-muted-foreground">
                {suggestion.organizationalMeasures.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Third-Country Transfers */}
          {suggestion.thirdCountryTransfers.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold">Third-Country Transfers</h4>
              <div className="space-y-2">
                {suggestion.thirdCountryTransfers.map((transfer) => (
                  <div key={transfer.destination} className="rounded-md border p-3">
                    <span className="text-sm font-medium">{transfer.destination}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      via {transfer.transferMechanism}
                    </span>
                    {transfer.additionalSafeguards.length > 0 && (
                      <ul className="mt-1 list-inside list-disc text-[11px] text-muted-foreground">
                        {transfer.additionalSafeguards.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
