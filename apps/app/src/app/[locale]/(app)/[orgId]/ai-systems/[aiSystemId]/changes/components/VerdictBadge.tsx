import { useTranslations } from 'next-intl';

export type ModificationVerdict = 'none' | 'minor' | 'substantial' | 'needs_review';

/**
 * Colour carries the action, not the drama. `substantial` is destructive-red
 * because it voids an Art. 111 exemption and forces a fresh conformity
 * assessment; `needs_review` is warning-amber because a human has to decide;
 * `minor` and `none` are muted because they are records, not tasks.
 */
export function verdictBadgeClass(verdict: ModificationVerdict): string {
  switch (verdict) {
    case 'substantial':
      return 'bg-destructive/10 text-destructive border-destructive/20';
    case 'needs_review':
      return 'bg-warning/10 text-warning-foreground border-warning/30';
    case 'minor':
      return 'bg-muted text-muted-foreground border-border';
    default:
      return 'bg-muted/50 text-muted-foreground border-border';
  }
}

export function VerdictBadge({ verdict }: { verdict: ModificationVerdict }) {
  const t = useTranslations('aiSystems.changes.verdict');
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${verdictBadgeClass(verdict)}`}
    >
      {t(verdict)}
    </span>
  );
}
