import { db } from '@db/server';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { History } from 'lucide-react';
import { getMessages, getTranslations } from 'next-intl/server';

/**
 * Append-only change log viewer on the Asset detail page.
 * BAIT §8.4 + DORA Art. 9(2)(b) — auditor's first question is "who
 * changed what, when?". This card answers it inline.
 *
 * Shows the last 50 mutations. Older history is in the database;
 * pagination can come in v2 if customers ask.
 */
export async function ChangeLogCard({ assetId }: { assetId: string }) {
  const t = await getTranslations('securityHub.assets.changeLog');
  const messages = await getMessages();
  const fieldLabels =
    (messages as Record<string, unknown>)?.securityHub != null
      ? ((((messages as Record<string, unknown>).securityHub as Record<string, unknown>)
          ?.assets as Record<string, unknown>)?.changeLog as Record<string, unknown>)
          ?.fieldLabel as Record<string, string> | undefined
      : undefined;
  const humanize = (field: string): string => fieldLabels?.[field] ?? field;

  const logs = await db.assetChangeLog.findMany({
    where: { assetId },
    orderBy: { changedAt: 'desc' },
    take: 50,
    include: {
      changedBy: {
        select: { user: { select: { name: true, email: true } } },
      },
    },
  });

  if (logs.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            <CardTitle>{t('title')}</CardTitle>
          </div>
          <CardDescription>{t('emptyState')}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const changeTypeBadge: Record<string, string> = {
    created: 'bg-primary/10 text-primary border-primary/30',
    updated: 'bg-secondary text-secondary-foreground border-border',
    deleted: 'bg-destructive/10 text-destructive border-destructive/30',
    stride_updated: 'bg-warning/10 text-warning-foreground border-warning/30',
    dependencies_updated: 'bg-accent text-accent-foreground border-border',
    imported: 'bg-muted text-muted-foreground border-border',
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-muted-foreground" />
          <CardTitle>{t('title')}</CardTitle>
        </div>
        <CardDescription>{t('description', { count: logs.length })}</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {logs.map((log) => {
            const actorName =
              log.changedBy?.user?.name ?? log.changedBy?.user?.email ?? t('systemActor');
            return (
              <li key={log.id} className="rounded-md border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={changeTypeBadge[log.changeType]}>
                      {t(`changeType.${log.changeType}`)}
                    </Badge>
                    <span className="text-sm font-medium">{actorName}</span>
                  </div>
                  <time className="text-xs text-muted-foreground">
                    {new Date(log.changedAt).toLocaleString('de-DE')}
                  </time>
                </div>
                {log.changedFields.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {log.changedFields.map((field) => (
                      <Badge key={field} variant="secondary" className="text-[10px]">
                        {humanize(field)}
                      </Badge>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {logs.length === 50 && (
          <p className="mt-3 text-xs text-muted-foreground">{t('truncatedHint')}</p>
        )}
      </CardContent>
    </Card>
  );
}
