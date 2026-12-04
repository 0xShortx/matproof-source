import { getTranslations } from 'next-intl/server';
import {
  getGrantByAccessToken,
  getPoliciesByToken,
  getComplianceResourcesByToken,
  getTrustDocumentsByToken,
} from '../../lib/trust-api';
import { AccessPortal } from './AccessPortal';

export default async function AccessPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const t = await getTranslations('trust');

  let grant;
  try {
    grant = await getGrantByAccessToken(token);
  } catch {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">{t('accessDenied.title')}</h1>
          <p className="text-muted-foreground">
            {t('accessDenied.message')}
          </p>
        </div>
      </div>
    );
  }

  const [policies, complianceResources, documents] = await Promise.all([
    getPoliciesByToken(token).catch(() => []),
    getComplianceResourcesByToken(token).catch(() => []),
    getTrustDocumentsByToken(token).catch(() => []),
  ]);

  return (
    <AccessPortal
      token={token}
      grant={grant}
      policies={policies}
      complianceResources={complianceResources}
      documents={documents}
    />
  );
}
