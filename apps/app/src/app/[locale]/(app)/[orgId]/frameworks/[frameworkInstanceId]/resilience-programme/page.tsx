import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { serverApi } from '@/lib/server-api-client';
import { CreateProgrammeButton } from './components/CreateProgrammeButton';

type ProgrammeStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'needs_update'
  | 'archived';

interface ProgrammeRow {
  id: string;
  status: ProgrammeStatus;
  periodStart: string;
  periodEnd: string;
  lastTlptCompletedAt: string | null;
  nextTlptDueAt: string | null;
  createdAt: string;
  approvedBy: { user: { name: string | null } | null } | null;
}

interface ProgrammeListResponse {
  data: ProgrammeRow[];
  total: number;
}

function statusBadge(status: ProgrammeStatus): string {
  switch (status) {
    case 'approved':
      return 'bg-primary/10 text-primary';
    case 'in_review':
      return 'bg-warning/10 text-warning-foreground';
    case 'needs_update':
      return 'bg-destructive/10 text-destructive';
    case 'archived':
      return 'bg-muted text-muted-foreground line-through';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export default async function ResilienceProgrammeListPage(props: {
  params: Promise<{ orgId: string; frameworkInstanceId: string }>;
}) {
  const { orgId, frameworkInstanceId } = await props.params;

  const res = await serverApi.get(
    `/v1/resilience-testing-programmes?frameworkInstanceId=${encodeURIComponent(frameworkInstanceId)}&pageSize=100`,
    orgId,
  );

  // 403 = the org is missing one of the two required products. Show an upsell
  // rather than an error — the gate is on the capability, not the framework.
  if (res.status === 403) {
    return (
      <PageLayout>
        <PageHeader
          title="DORA Resilience Testing Programme"
          description="Roll your penetration tests up into auditor-ready DORA Art. 24–27 evidence."
        />
        <section className="rounded-lg border p-10 text-center">
          <h3 className="text-base font-semibold">Requires two products</h3>
          <p className="mx-auto mt-2 max-w-prose text-sm text-muted-foreground">
            The Resilience Testing Programme bridges your testing and compliance
            products: it turns the penetration tests you run into a programme-level
            DORA Art. 24–27 artifact, tracks the 3-year TLPT cadence, and attaches
            the result to your DORA framework. It needs both the{' '}
            <strong>Penetration Testing</strong> and <strong>Compliance</strong>{' '}
            products enabled.
          </p>
          <div className="mt-6">
            <Link
              href={`/upgrade/${orgId}`}
              className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              View plans
            </Link>
          </div>
        </section>
      </PageLayout>
    );
  }

  const list = (res.data as ProgrammeListResponse | null) ?? { data: [], total: 0 };

  return (
    <PageLayout>
      <PageHeader
        title="DORA Resilience Testing Programme"
        description="Articles 24–27 — your digital operational resilience testing programme, evidenced from the tests you actually ran."
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/${orgId}/frameworks/${frameworkInstanceId}`}
              className="text-sm text-muted-foreground hover:underline"
            >
              ← DORA framework
            </Link>
            <CreateProgrammeButton
              orgId={orgId}
              frameworkInstanceId={frameworkInstanceId}
            />
          </div>
        }
      />

      {list.data.length === 0 ? (
        <section className="rounded-lg border p-10 text-center">
          <h3 className="text-base font-semibold">No programme yet</h3>
          <p className="mx-auto mt-2 max-w-prose text-sm text-muted-foreground">
            Create a programme for the period to roll your penetration tests
            (including any TLPT exercises) into a single auditor-ready DORA Art.
            24–27 document.
          </p>
          <div className="mt-6">
            <CreateProgrammeButton
              orgId={orgId}
              frameworkInstanceId={frameworkInstanceId}
            />
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Period</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Last TLPT</th>
                <th className="px-4 py-3 text-left font-medium">Next TLPT due</th>
                <th className="px-4 py-3 text-left font-medium">Approver</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((p) => {
                const dueSoon =
                  p.nextTlptDueAt &&
                  new Date(p.nextTlptDueAt).getTime() - Date.now() <
                    90 * 24 * 60 * 60 * 1000;
                return (
                  <tr key={p.id} className="border-t hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <Link
                        href={`/${orgId}/frameworks/${frameworkInstanceId}/resilience-programme/${p.id}`}
                        className="font-medium hover:underline"
                      >
                        {new Date(p.periodStart).getUTCFullYear()}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge(p.status)}`}
                      >
                        {p.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {p.lastTlptCompletedAt
                        ? new Date(p.lastTlptCompletedAt).toLocaleDateString()
                        : '— none in scope'}
                    </td>
                    <td className="px-4 py-3">
                      {p.nextTlptDueAt ? (
                        <span
                          className={
                            dueSoon ? 'text-destructive font-medium' : 'text-muted-foreground'
                          }
                        >
                          {new Date(p.nextTlptDueAt).toLocaleDateString()}
                          {dueSoon ? ' • due soon' : ''}
                        </span>
                      ) : (
                        <span className="text-destructive">TLPT not evidenced</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {p.approvedBy?.user?.name ?? '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'DORA Resilience Testing Programme' };
}
