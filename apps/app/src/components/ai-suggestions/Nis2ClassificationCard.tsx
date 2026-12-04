'use client';

const ENTITY_COLORS: Record<string, string> = {
  essential: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400',
  important: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400',
  out_of_scope: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400',
};

interface Nis2Suggestion {
  entityType: string;
  sector: string;
  subsector: string | null;
  confidence: number;
  reasoning: string;
  sizeThresholdMet: boolean;
  obligations: string[];
  reportingRequirements: string[];
  supervisoryAuthority: string | null;
  penaltyExposure: string;
  classifiedAt: string;
}

export function Nis2ClassificationCard({
  suggestion,
}: {
  suggestion: Nis2Suggestion | null;
}) {
  if (!suggestion) return null;

  // Guard against partial/legacy blobs (an interrupted AI generation persisting
  // only some fields). Rendering one would throw on the first missing field
  // (entityType.charAt, obligations.length, …) and crash the whole Overview via
  // the error boundary — so treat an incomplete blob as absent.
  const s = suggestion as Partial<Nis2Suggestion>;
  if (
    typeof s.entityType !== 'string' ||
    typeof s.confidence !== 'number' ||
    !Array.isArray(s.obligations) ||
    !Array.isArray(s.reportingRequirements)
  ) {
    return null;
  }

  const colorClass = ENTITY_COLORS[suggestion.entityType] ?? ENTITY_COLORS.out_of_scope;
  const confidence = Math.round(suggestion.confidence * 100);

  return (
    <section className="rounded-lg border p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="h-5 w-5 text-blue-600 dark:text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <h3 className="text-base font-semibold">NIS2 Entity Classification</h3>
        </div>
        <span className="text-xs text-muted-foreground">{confidence}% confidence</span>
      </div>

      <div className="mb-4 flex items-center gap-3">
        <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${colorClass}`}>
          {suggestion.entityType === 'out_of_scope'
            ? 'Out of Scope'
            : suggestion.entityType.charAt(0).toUpperCase() + suggestion.entityType.slice(1) + ' Entity'}
        </span>
        <span className="text-sm text-muted-foreground">
          Sector: {suggestion.sector}
          {suggestion.subsector ? ` / ${suggestion.subsector}` : ''}
        </span>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">{suggestion.reasoning}</p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {suggestion.obligations.length > 0 && (
          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Obligations
            </h4>
            <ul className="list-inside list-disc text-xs text-muted-foreground">
              {suggestion.obligations.slice(0, 5).map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </div>
        )}

        {suggestion.reportingRequirements.length > 0 && (
          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Reporting Requirements
            </h4>
            <ul className="list-inside list-disc text-xs text-muted-foreground">
              {suggestion.reportingRequirements.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-3 border-t pt-3">
        <div className="text-xs">
          <span className="font-medium text-muted-foreground">Penalty exposure: </span>
          <span className="font-semibold text-foreground">{suggestion.penaltyExposure}</span>
        </div>
        {suggestion.supervisoryAuthority && (
          <div className="text-xs">
            <span className="font-medium text-muted-foreground">Supervisory authority: </span>
            <span className="font-semibold text-foreground">{suggestion.supervisoryAuthority}</span>
          </div>
        )}
        <div className="text-xs">
          <span className="font-medium text-muted-foreground">Size threshold met: </span>
          <span className="font-semibold text-foreground">
            {suggestion.sizeThresholdMet ? 'Yes' : 'No'}
          </span>
        </div>
      </div>
    </section>
  );
}
