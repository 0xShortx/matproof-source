import { getTranslations } from 'next-intl/server';
import { getNdaByToken } from '../../lib/trust-api';
import { NdaSigningForm } from './NdaSigningForm';

export default async function NdaPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const t = await getTranslations('trust');

  let nda;
  try {
    nda = await getNdaByToken(token);
  } catch {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">{t('nda.ndaNotFound')}</h1>
          <p className="text-muted-foreground">
            {t('nda.ndaNotFoundMessage')}
          </p>
        </div>
      </div>
    );
  }

  return <NdaSigningForm token={token} nda={nda} />;
}
