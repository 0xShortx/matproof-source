'use client';

import { useTranslations } from 'next-intl';
import { formatDistanceToNow } from 'date-fns';

interface AiSystemDetailsProps {
  system: {
    id: string;
    conformityStatus: string;
    technicalDocStatus: string;
    humanOversightType: string | null;
    transparencyObligationMet: boolean;
    euDatabaseRegistered: boolean;
    euDatabaseId: string | null;
    createdAt: string;
    updatedAt: string;
    lastAssessedAt: string | null;
    conformityAssessments?: any[];
  };
}

export function AiSystemDetails({ system }: AiSystemDetailsProps) {
  const t = useTranslations('aiSystems');

  return (
    <section className="rounded-lg border p-4">
      <h4 className="mb-3 text-sm font-semibold">{t('details')}</h4>
      <dl className="space-y-2 text-sm">
        <div>
          <dt className="text-muted-foreground">{t('conformity')}</dt>
          <dd className="font-medium capitalize">{system.conformityStatus.replace(/_/g, ' ')}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('technicalDocumentation')}</dt>
          <dd className="font-medium capitalize">{system.technicalDocStatus.replace(/_/g, ' ')}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('humanOversight')}</dt>
          <dd className="font-medium capitalize">
            {system.humanOversightType
              ? system.humanOversightType.replace(/_/g, ' ')
              : '-'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('transparency')}</dt>
          <dd className="font-medium">
            {system.transparencyObligationMet ? t('met') : t('notMet')}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('euDatabase')}</dt>
          <dd className="font-medium">
            {system.euDatabaseRegistered
              ? system.euDatabaseId || t('registered')
              : t('notRegistered')}
          </dd>
        </div>
        <div className="border-t pt-2">
          <dt className="text-muted-foreground">{t('created')}</dt>
          <dd className="font-medium">
            {formatDistanceToNow(new Date(system.createdAt), { addSuffix: true })}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('updated')}</dt>
          <dd className="font-medium">
            {formatDistanceToNow(new Date(system.updatedAt), { addSuffix: true })}
          </dd>
        </div>
      </dl>
    </section>
  );
}
