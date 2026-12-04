import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { ShieldCheck } from 'lucide-react';

interface ComplianceEvidenceCardProps {
  orgId: string;
  reportId: string;
}

/**
 * Compact summary of the PentestControlEvidence rows the scan-complete
 * webhook wrote for this report. Surfaces the "automated evidence" value
 * prop directly on the report page so customers and auditors see the
 * cross-framework reach in one glance, not as a separate dashboard hop.
 *
 * Returns null when the org has zero evidence (scan still running, or
 * webhook not yet processed) so the page degrades cleanly.
 */
export async function ComplianceEvidenceCard({ orgId, reportId }: ComplianceEvidenceCardProps) {
  const evidence = await db.pentestControlEvidence.findMany({
    where: { testRun: { providerRunId: reportId, organizationId: orgId } },
    select: {
      passed: true,
      requirement: {
        select: {
          framework: { select: { name: true } },
        },
      },
    },
  });

  if (evidence.length === 0) return null;

  const frameworkStats = new Map<string, { total: number; passed: number }>();
  for (const row of evidence) {
    const name = row.requirement.framework.name;
    const stats = frameworkStats.get(name) ?? { total: 0, passed: 0 };
    stats.total += 1;
    if (row.passed) stats.passed += 1;
    frameworkStats.set(name, stats);
  }

  const frameworks = Array.from(frameworkStats.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.total - a.total);

  const totalRows = evidence.length;
  const totalPassed = evidence.filter((r) => r.passed).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <CardTitle>Compliance Evidence</CardTitle>
        </div>
        <CardDescription>
          This scan produced <strong>{totalRows}</strong> control evidence record
          {totalRows === 1 ? '' : 's'} across <strong>{frameworks.length}</strong> framework
          {frameworks.length === 1 ? '' : 's'} — auditor-ready, automatically maintained.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {frameworks.map((fw) => (
            <Badge
              key={fw.name}
              variant={fw.passed === fw.total ? 'default' : 'outline'}
            >
              {fw.name} · {fw.passed}/{fw.total}
            </Badge>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Each evidence row links this pentest to a specific framework requirement
          (e.g. NIS 2 Art. 21, DORA Art. 9, ISO 27001 A.8.28). View them on the
          framework pages.
        </p>
      </CardContent>
    </Card>
  );
}
