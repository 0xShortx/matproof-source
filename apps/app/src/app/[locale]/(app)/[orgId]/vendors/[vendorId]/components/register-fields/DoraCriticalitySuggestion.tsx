'use client';

import type { Vendor } from '@db';

const CRITICALITY_COLORS: Record<string, string> = {
  critical: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800',
  important: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800',
  standard: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
};

interface DoraSuggestion {
  suggestedCriticality: string;
  confidence: number;
  reasoning: string;
  criticalityFactors: string[];
  regulatoryReferences: string[];
  riskIndicators: string[];
  recommendedActions: string[];
  classifiedAt: string;
  mariskClassification?: MariskClassification;
}

interface MariskClassification {
  isOutsourcing: boolean;
  isMaterial: string;
  confidence: number;
  reasoning: string;
  materialityFactors: string[];
  regulatoryReferences: string[];
  bafinNotificationRequired: boolean;
  classifiedAt: string;
}

export function DoraCriticalitySuggestion({ vendor }: { vendor: Vendor }) {
  const suggestion = vendor.doraCriticalitySuggestion as DoraSuggestion | null;

  if (!suggestion) return null;

  const colorClass = CRITICALITY_COLORS[suggestion.suggestedCriticality] ?? CRITICALITY_COLORS.standard;
  const confidence = Math.round(suggestion.confidence * 100);

  return (
    <div className="mb-6 rounded-lg border-2 border-blue-200 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
      <div className="mb-2 flex items-center gap-2">
        <svg className="h-4 w-4 text-blue-600 dark:text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
        <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">
          AI Classification Suggestion
        </span>
        <span className="text-xs text-blue-500 dark:text-blue-400">
          {confidence}% confidence
        </span>
      </div>

      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Suggested criticality:</span>
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}>
          {suggestion.suggestedCriticality.toUpperCase()}
        </span>
      </div>

      <p className="mb-3 text-sm text-muted-foreground">{suggestion.reasoning}</p>

      {suggestion.criticalityFactors.length > 0 && (
        <div className="mb-2">
          <span className="text-xs font-medium text-muted-foreground">Key factors:</span>
          <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
            {suggestion.criticalityFactors.slice(0, 3).map((factor) => (
              <li key={factor}>{factor}</li>
            ))}
          </ul>
        </div>
      )}

      {suggestion.regulatoryReferences.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {suggestion.regulatoryReferences.slice(0, 4).map((ref) => (
            <span
              key={ref}
              className="inline-flex items-center rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
            >
              {ref}
            </span>
          ))}
        </div>
      )}

      {/* BaFin MaRisk Classification */}
      {suggestion.mariskClassification && (
        <MariskSuggestionSection marisk={suggestion.mariskClassification} />
      )}
    </div>
  );
}

const MARISK_COLORS: Record<string, string> = {
  material: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800',
  non_material: 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800',
  not_outsourcing: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
};

function MariskSuggestionSection({ marisk }: { marisk: MariskClassification }) {
  const colorClass = MARISK_COLORS[marisk.isMaterial] ?? MARISK_COLORS.non_material;
  const confidence = Math.round(marisk.confidence * 100);
  const label =
    marisk.isMaterial === 'material'
      ? 'WESENTLICHE AUSLAGERUNG'
      : marisk.isMaterial === 'non_material'
        ? 'NICHT-WESENTLICHE AUSLAGERUNG'
        : 'KEINE AUSLAGERUNG';

  return (
    <div className="mt-4 border-t border-blue-200 pt-4 dark:border-blue-800">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">
          BaFin MaRisk AT 9
        </span>
        <span className="text-xs text-blue-500 dark:text-blue-400">
          {confidence}% confidence
        </span>
        {marisk.bafinNotificationRequired && (
          <span className="inline-flex items-center rounded-full border border-red-200 bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-400">
            BaFin notification required
          </span>
        )}
      </div>

      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Classification:</span>
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}>
          {label}
        </span>
      </div>

      <p className="mb-2 text-sm text-muted-foreground">{marisk.reasoning}</p>

      {marisk.materialityFactors.length > 0 && (
        <div>
          <span className="text-xs font-medium text-muted-foreground">Materiality factors:</span>
          <ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">
            {marisk.materialityFactors.slice(0, 3).map((factor) => (
              <li key={factor}>{factor}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
