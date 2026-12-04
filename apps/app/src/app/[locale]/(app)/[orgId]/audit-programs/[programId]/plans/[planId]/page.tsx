import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api-client';
import { db } from '@db/server';
import { PlanDetailActions } from './components/PlanDetailActions';
import { AuditPlanScopePanel } from './components/AuditPlanScopePanel';

export default async function AuditPlanDetailPage(props: {
  params: Promise<{ orgId: string; programId: string; planId: string }>;
}) {
  const { orgId, programId, planId } = await props.params;

  // The route is /v1/audit-programs/plans/:planId, not /v1/audit-plans/:planId.
  // There is no audit-plans controller — the old paths 404'd, `plan` came back
  // null, and this page rendered "Audit plan not found" for a plan that exists.
  // Every other audit action already used the audit-programs prefix.
  //
  // The findings call is gone rather than corrected: no GET findings route
  // exists, and `planInclude` on the API already returns planFindings with the
  // finding attached, so the data was always in the plan payload.
  const [planRes, membersRes] = await Promise.all([
    serverApi.get(`/v1/audit-programs/plans/${planId}`, orgId),
    serverApi.get(`/v1/members`, orgId),
  ]);

  const plan = planRes.data as any;
  const findings = (plan?.planFindings ?? []) as any[];
  const members = (membersRes.data || []) as any[];
  const scope = await getPlanScope(planId, orgId);

  if (!plan) {
    return (
      <PageLayout>
        <p>Audit plan not found</p>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <PageHeader title={plan.name} actions={<PlanDetailActions planId={planId} members={members} />} />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Plan Info */}
        <div className="space-y-4 md:col-span-1">
          <div className="rounded-lg border p-4">
            <h3 className="mb-3 text-sm font-medium">Plan Details</h3>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <PlanStatusBadge status={plan.status} />
                </dd>
              </div>
              {plan.startDate && plan.endDate && (
                <div>
                  <dt className="text-muted-foreground">Period</dt>
                  <dd>
                    {new Date(plan.startDate).toLocaleDateString()} –{' '}
                    {new Date(plan.endDate).toLocaleDateString()}
                  </dd>
                </div>
              )}
              {plan.fieldworkStart && plan.fieldworkEnd && (
                <div>
                  <dt className="text-muted-foreground">Fieldwork</dt>
                  <dd>
                    {new Date(plan.fieldworkStart).toLocaleDateString()} –{' '}
                    {new Date(plan.fieldworkEnd).toLocaleDateString()}
                  </dd>
                </div>
              )}
              {plan.methodology && (
                <div>
                  <dt className="text-muted-foreground">Methodology</dt>
                  <dd>{plan.methodology}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Team Assignments */}
          <div className="rounded-lg border p-4">
            <h3 className="mb-3 text-sm font-medium">
              Team ({plan.assignments?.length || 0})
            </h3>
            {plan.assignments?.length === 0 ? (
              <p className="text-sm text-muted-foreground">No team members assigned</p>
            ) : (
              <ul className="space-y-2">
                {plan.assignments?.map((a: any) => (
                  <li key={a.id} className="flex items-center justify-between text-sm">
                    <span>{a.member?.user?.name || a.member?.user?.email}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">
                      {a.role.replace('_', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="space-y-6 md:col-span-2">
          <AuditPlanScopePanel
            orgId={orgId}
            planId={planId}
            selected={scope.selected}
            options={scope.options}
          />

          {/* Free-text scope & objectives. Kept for notes; the structured scope
              lives in the panel above. */}
          {(plan.scope || plan.objectives) && (
            <div className="rounded-lg border p-4">
              {plan.scope && (
                <div className="mb-4">
                  <h3 className="mb-2 text-sm font-medium">Scope</h3>
                  <div className="prose prose-sm max-w-none text-muted-foreground">
                    {plan.scope}
                  </div>
                </div>
              )}
              {plan.objectives && (
                <div>
                  <h3 className="mb-2 text-sm font-medium">Objectives</h3>
                  <div className="prose prose-sm max-w-none text-muted-foreground">
                    {plan.objectives}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Workpapers */}
          <div className="rounded-lg border p-4">
            <h3 className="mb-3 text-sm font-medium">
              Workpapers ({plan.workpapers?.length || 0})
            </h3>
            {plan.workpapers?.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground">No workpapers yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {plan.workpapers?.map((wp: any) => (
                  <div
                    key={wp.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div>
                      <h4 className="text-sm font-medium">{wp.title}</h4>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {wp.reference && <span>{wp.reference}</span>}
                        <span className="capitalize">{wp.area}</span>
                      </div>
                    </div>
                    <WorkpaperStatusBadge status={wp.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Linked Findings */}
          <div className="rounded-lg border p-4">
            <h3 className="mb-3 text-sm font-medium">
              Findings ({findings.length})
            </h3>
            {findings.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm text-muted-foreground">No findings linked</p>
              </div>
            ) : (
              <div className="space-y-2">
                {findings.map((f: any) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div>
                      <h4 className="text-sm font-medium">{f.finding?.content || f.content || f.finding?.title || f.title}</h4>
                      <p className="text-xs text-muted-foreground capitalize">
                        {f.finding?.status || f.status}
                      </p>
                    </div>
                    {(f.finding?.severity || f.severity) && (
                      <SeverityBadge severity={f.finding?.severity || f.severity} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  );
}

function PlanStatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    planning: 'bg-secondary text-secondary-foreground',
    fieldwork: 'bg-warning/10 text-warning-foreground',
    reporting: 'bg-primary/10 text-primary',
    review: 'bg-warning/10 text-warning-foreground',
    completed: 'bg-primary/10 text-primary',
    cancelled: 'bg-destructive/10 text-destructive',
  };

  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] || colors.draft}`}
    >
      {status}
    </span>
  );
}

function WorkpaperStatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    in_progress: 'bg-warning/10 text-warning-foreground',
    completed: 'bg-primary/10 text-primary',
    reviewed: 'bg-primary/10 text-primary',
  };

  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] || colors.draft}`}
    >
      {status?.replace('_', ' ')}
    </span>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical: 'bg-destructive/15 text-destructive font-semibold',
    high: 'bg-destructive/10 text-destructive',
    medium: 'bg-warning/10 text-warning-foreground',
    low: 'bg-primary/10 text-primary',
    informational: 'bg-muted text-muted-foreground',
  };

  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${colors[severity] || colors.informational}`}
    >
      {severity}
    </span>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Audit Plan' };
}

/**
 * The plan's structured scope, plus everything it could point at.
 *
 * Read straight from the database rather than the REST API: the scope relation
 * is new and no endpoint exposes it yet. Options are the organization's own
 * rows only, which is also what the server action re-checks before writing.
 */
async function getPlanScope(planId: string, organizationId: string) {
  const [scopeItems, vendors, controls, frameworkInstances] = await Promise.all([
    db.auditPlanScope.findMany({
      where: { auditPlanId: planId, auditPlan: { organizationId } },
      select: { vendorId: true, controlId: true, frameworkInstanceId: true },
    }),
    db.vendor.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    db.control.findMany({
      where: { organizationId, deletedAt: null, archivedAt: null },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    db.frameworkInstance.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, framework: { select: { name: true } } },
    }),
  ]);

  return {
    selected: {
      vendorIds: scopeItems.flatMap((i) => (i.vendorId ? [i.vendorId] : [])),
      controlIds: scopeItems.flatMap((i) => (i.controlId ? [i.controlId] : [])),
      frameworkInstanceIds: scopeItems.flatMap((i) =>
        i.frameworkInstanceId ? [i.frameworkInstanceId] : [],
      ),
    },
    options: {
      vendors,
      controls,
      frameworks: frameworkInstances
        .map((f) => ({ id: f.id, name: f.framework?.name ?? f.id }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    },
  };
}
