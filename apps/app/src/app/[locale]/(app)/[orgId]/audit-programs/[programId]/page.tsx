import { Breadcrumb } from '@matproof/design-system';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyCard,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api-client';
import { ProgramActions } from './components/ProgramActions';

const AUDIT_TYPE_LABELS: Record<string, string> = {
  stage_1_documentation: 'Stage 1 — Documentation Review',
  stage_2_certification: 'Stage 2 — Certification Audit',
  surveillance_year_1: 'Surveillance — Year 1',
  surveillance_year_2: 'Surveillance — Year 2',
  recertification: 'Recertification',
  internal: 'Internal Audit',
  readiness: 'Readiness Assessment',
  custom: 'Custom',
};

export default async function AuditProgramDetailPage(props: {
  params: Promise<{ orgId: string; programId: string }>;
}) {
  const { orgId, programId } = await props.params;
  const res = await serverApi.get(`/v1/audit-programs/${programId}`, orgId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const program = res.data as any;

  if (!program) {
    return (
      <PageLayout>
        <Breadcrumb
          items={[
            {
              label: 'Audit Programs',
              href: `/${orgId}/audit-programs`,
              props: { render: <Link href={`/${orgId}/audit-programs`} /> },
            },
            { label: 'Not found', isCurrent: true },
          ]}
        />
        <PageHeader title="Audit program not found" />
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            The program you&apos;re looking for doesn&apos;t exist or isn&apos;t in this organization.
          </CardContent>
        </Card>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <Breadcrumb
        items={[
          {
            label: 'Audit Programs',
            href: `/${orgId}/audit-programs`,
            props: { render: <Link href={`/${orgId}/audit-programs`} /> },
          },
          { label: program.name, isCurrent: true },
        ]}
      />
      <PageHeader title={program.name} actions={<ProgramActions programId={programId} />} />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Info Card */}
        <Card className="md:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Program Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2.5 text-sm">
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="mt-0.5">
                  <ProgramStatusBadge status={program.status} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Year</dt>
                <dd>{program.year}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Frequency</dt>
                <dd className="capitalize">{program.frequency?.replace('_', ' ')}</dd>
              </div>
              {program.framework && (
                <div>
                  <dt className="text-muted-foreground">Framework</dt>
                  <dd>
                    {program.framework.name}
                    {program.framework.version && (
                      <span className="ml-1 text-xs text-muted-foreground">
                        v{program.framework.version}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {program.leadAuditor?.user && (
                <div>
                  <dt className="text-muted-foreground">Lead Auditor</dt>
                  <dd>{program.leadAuditor.user.name || program.leadAuditor.user.email}</dd>
                </div>
              )}
              {program.description && (
                <div>
                  <dt className="text-muted-foreground">Description</dt>
                  <dd className="text-foreground/90">{program.description}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        {/* Plans */}
        <div className="md:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">
              Audit Plans{' '}
              <span className="font-normal text-muted-foreground">
                ({program.plans?.length || 0})
              </span>
            </h2>
          </div>
          {program.plans?.length === 0 ? (
            <EmptyCard
              title="No audit plans yet"
              description="Create your first audit plan to schedule fieldwork, assign auditors, and track findings."
            />
          ) : (
            <div className="space-y-3">
              {program.plans?.map(
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (plan: any) => (
                  <Link
                    key={plan.id}
                    href={`/${orgId}/audit-programs/${programId}/plans/${plan.id}`}
                    className="block transition-colors"
                  >
                    <Card className="transition-colors hover:bg-muted/50">
                      <CardContent className="py-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <h3 className="font-medium">{plan.name}</h3>
                            {plan.auditType && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {AUDIT_TYPE_LABELS[plan.auditType] || plan.auditType}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                              {plan.startDate && plan.endDate && (
                                <span>
                                  {new Date(plan.startDate).toLocaleDateString()} –{' '}
                                  {new Date(plan.endDate).toLocaleDateString()}
                                </span>
                              )}
                              {plan.fieldworkStart && plan.fieldworkEnd && (
                                <>
                                  {plan.startDate && plan.endDate && <span>&middot;</span>}
                                  <span>
                                    Fieldwork:{' '}
                                    {new Date(plan.fieldworkStart).toLocaleDateString()} –{' '}
                                    {new Date(plan.fieldworkEnd).toLocaleDateString()}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <PlanStatusBadge status={plan.status} />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ),
              )}
            </div>
          )}
        </div>
      </div>
    </PageLayout>
  );
}

function ProgramStatusBadge({ status }: { status: string }) {
  const variant = (
    {
      planned: 'secondary',
      active: 'success',
      completed: 'default',
      archived: 'outline',
    } as const
  )[status as 'planned' | 'active' | 'completed' | 'archived'] || 'secondary';
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}

function PlanStatusBadge({ status }: { status: string }) {
  // AuditPlanStatus: draft / planning / fieldwork / reporting / review / completed / cancelled
  const variant = (
    {
      draft: 'secondary',
      planning: 'secondary',
      fieldwork: 'warning',
      reporting: 'warning',
      review: 'warning',
      completed: 'success',
      cancelled: 'outline',
    } as const
  )[
    status as
      | 'draft'
      | 'planning'
      | 'fieldwork'
      | 'reporting'
      | 'review'
      | 'completed'
      | 'cancelled'
  ] || 'secondary';
  return (
    <Badge variant={variant} className="shrink-0 capitalize">
      {status}
    </Badge>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Audit Program' };
}
