import { Badge, Card, CardContent, EmptyCard, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api-client';
import { CreateAuditProgramSheet } from './components/CreateAuditProgramSheet';

export default async function AuditProgramsPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('auditPrograms');
  const res = await serverApi.get(`/v1/audit-programs`, orgId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const programs = (res.data || []) as any[];

  return (
    <PageLayout>
      <PageHeader title={t('auditPrograms')} actions={<CreateAuditProgramSheet />} />

      {programs.length === 0 ? (
        <EmptyCard
          title={t('noAuditProgramsYet')}
          description={t('createProgramToStart')}
        />
      ) : (
        <div className="space-y-3">
          {programs.map(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (program: any) => (
              <Link
                key={program.id}
                href={`/${orgId}/audit-programs/${program.id}`}
                className="block transition-colors"
              >
                <Card className="transition-colors hover:bg-muted/50">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium">{program.name}</h3>
                        {program.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {program.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span>{program.year}</span>
                          <span>&middot;</span>
                          <span className="capitalize">
                            {program.frequency?.replace('_', ' ')}
                          </span>
                          {program.framework && (
                            <>
                              <span>&middot;</span>
                              <span>{program.framework.name}</span>
                            </>
                          )}
                          <span>&middot;</span>
                          <span>
                            {program.plans?.length || 0} plan
                            {program.plans?.length === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                      <ProgramStatusBadge status={program.status} />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ),
          )}
        </div>
      )}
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
    <Badge variant={variant} className="shrink-0 capitalize">
      {status}
    </Badge>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Audit Programs' };
}
