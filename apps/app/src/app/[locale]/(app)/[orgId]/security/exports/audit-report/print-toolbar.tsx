'use client';

import { Button } from '@matproof/ui/button';
import { Printer } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function PrintToolbar() {
  const t = useTranslations('securityHub.exports.report');

  return (
    <div className="no-print mb-6 flex items-center justify-between rounded-lg border border-border bg-muted px-4 py-3">
      <p className="text-sm text-muted-foreground">{t('printHint')}</p>
      <Button onClick={() => window.print()}>
        <Printer className="mr-1.5 h-4 w-4" />
        {t('printButton')}
      </Button>
    </div>
  );
}
