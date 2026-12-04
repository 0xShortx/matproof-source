import { db } from '@db/server';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Badge } from '@matproof/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui';
import { getTranslations } from 'next-intl/server';

/**
 * Catalog requirement IDs that the daily sanctions screening covers as
 * automated supporting evidence. Currently NIS2 21(2)(d), DORA 28(6),
 * and ISO 27001 A.5.19. Add an ID here to surface the panel on a new
 * requirement page — no schema work needed.
 */
const SANCTIONS_REQUIREMENT_IDS = new Set<string>([
  // NIS2 Art. 21(2)(d) — supply chain security
  'frk_rq_nis2_ch4_art21_2d_02', // Supplier Risk Assessment
  'frk_rq_nis2_ch4_art21_2d_04', // Supplier Monitoring
  // DORA Art. 28
  'frk_rq_dora_ch5_art28_6_01', // (6) Due Diligence
  // ISO 27001:2022
  'frk_rq_681ed29613b703c7f368ffdc', // A.5.19 — Information security in supplier relationships
]);

interface Props {
  requirementId: string;
  organizationId: string;
}

/**
 * Auditor-facing panel showing the live state of automated vendor
 * sanctions screening as supporting evidence for the relevant
 * requirement. Reads VendorEsgProfile directly — no EvidenceSubmission
 * rows are written. Returns null for any requirement we don't cover.
 */
export async function RequirementSanctionsEvidence({
  requirementId,
  organizationId,
}: Props) {
  if (!SANCTIONS_REQUIREMENT_IDS.has(requirementId)) return null;

  const t = await getTranslations('vendors.sanctions');

  const profiles = await db.vendorEsgProfile.findMany({
    where: { vendor: { organizationId } },
    select: {
      sanctionsStatus: true,
      sanctionsLastChecked: true,
      sanctionsMatchCount: true,
      vendor: { select: { id: true, name: true } },
    },
    orderBy: [
      { sanctionsStatus: 'asc' }, // confirmed_match / potential_match first alphabetically
      { sanctionsLastChecked: { sort: 'desc', nulls: 'last' } },
    ],
  });

  if (profiles.length === 0) return null;

  const counts = { clear: 0, flagged: 0, pending: 0 };
  for (const p of profiles) {
    if (p.sanctionsStatus === 'clear' || p.sanctionsStatus === 'screened_manual') {
      counts.clear++;
    } else if (
      p.sanctionsStatus === 'potential_match' ||
      p.sanctionsStatus === 'confirmed_match'
    ) {
      counts.flagged++;
    } else {
      counts.pending++;
    }
  }

  const badgeFor = (status: string) => {
    const config: Record<
      string,
      { label: string; variant: 'default' | 'destructive' | 'secondary' | 'outline' }
    > = {
      not_screened: { label: t('notScreened'), variant: 'secondary' },
      clear: { label: t('clear'), variant: 'default' },
      potential_match: { label: t('potentialMatch'), variant: 'destructive' },
      confirmed_match: { label: t('confirmedMatch'), variant: 'destructive' },
      screened_manual: { label: t('screenedManual'), variant: 'outline' },
    };
    return config[status] ?? { label: status, variant: 'secondary' as const };
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('evidencePanelTitle')}</CardTitle>
        <CardDescription>{t('evidencePanelDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4 grid grid-cols-3 gap-4">
          <SummaryStat label={t('clear')} value={counts.clear} tone="success" />
          <SummaryStat label={t('statFlagged')} value={counts.flagged} tone={counts.flagged > 0 ? 'danger' : 'muted'} />
          <SummaryStat label={t('statPending')} value={counts.pending} tone="muted" />
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('vendorColumn')}</TableHead>
              <TableHead>{t('columnHeader')}</TableHead>
              <TableHead>{t('lastCheckedColumn')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((p) => {
              const b = badgeFor(p.sanctionsStatus);
              return (
                <TableRow key={p.vendor.id}>
                  <TableCell>{p.vendor.name}</TableCell>
                  <TableCell>
                    <Badge variant={b.variant} className="w-fit">
                      {b.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {p.sanctionsLastChecked
                      ? new Date(p.sanctionsLastChecked).toLocaleDateString()
                      : t('neverChecked')}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

type Tone = 'default' | 'success' | 'muted' | 'danger';

function SummaryStat({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  const valueClass =
    tone === 'success'
      ? 'text-emerald-600 dark:text-emerald-500'
      : tone === 'danger'
        ? 'text-destructive'
        : tone === 'muted'
          ? 'text-muted-foreground'
          : 'text-foreground';
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={`text-2xl font-semibold ${valueClass}`}>{value}</span>
    </div>
  );
}
