'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import type { Vendor } from '@db';
import { useTranslations } from 'next-intl';
import { UpdateRegisterFieldsForm } from './update-register-fields-form';
import { DoraCriticalitySuggestion } from './DoraCriticalitySuggestion';

export function RegisterFields({ vendor }: { vendor: Vendor }) {
  const t = useTranslations('vendors');
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('doraRegisterTitle')}</CardTitle>
        <CardDescription>
          {t('doraRegisterDescription')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DoraCriticalitySuggestion vendor={vendor} />
        <UpdateRegisterFieldsForm vendor={vendor} />
      </CardContent>
    </Card>
  );
}
