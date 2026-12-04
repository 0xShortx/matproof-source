import { getTranslations } from 'next-intl/server';

export default async function Unauthorized() {
  const t = await getTranslations('portal');

  return (
    <div>
      <h1>{t('unauthorized')}</h1>
    </div>
  );
}
