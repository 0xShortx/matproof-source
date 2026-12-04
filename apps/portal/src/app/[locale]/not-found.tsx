import { useTranslations } from 'next-intl';

export default function NotFound() {
  const t = useTranslations('notFound');

  return (
    <div className="text-muted-foreground flex h-dvh flex-col items-center justify-center text-center text-sm">
      <h2 className="mb-2 text-xl font-semibold">{t('title')}</h2>
      <p className="mb-4">{t('description')}</p>
      <a href="/" className="underline">
        {t('returnHome')}
      </a>
    </div>
  );
}
