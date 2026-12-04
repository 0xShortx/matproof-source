import { Alert, AlertDescription, AlertTitle } from '@matproof/ui/alert';
import { AlertTriangle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

interface NoAccessMessageProps {
  message?: string;
}

export async function NoAccessMessage({ message }: NoAccessMessageProps) {
  const t = await getTranslations('portal');

  return (
    <Alert variant="destructive" className="mx-auto max-w-md">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{t('noAccess.title')}</AlertTitle>
      <AlertDescription>
        {message ?? t('noAccess.defaultMessage')}
      </AlertDescription>
    </Alert>
  );
}
