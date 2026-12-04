'use client';

import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useParams } from 'next/navigation';

export function NoPolicies() {
  const t = useTranslations('policies');
  const { orgId } = useParams<{ orgId: string }>();

  return (
    <Card className="w-full">
      <CardContent className="flex flex-col items-center justify-center p-6 text-center">
        <FileText className="text-muted-foreground mb-4 h-12 w-12" />
        <h3 className="mb-2 text-lg font-semibold">{t('noPoliciesYet')}</h3>
        <p className="text-muted-foreground mb-6">{t('getStartedCreatingPolicy')}</p>
        <Link href={`/${orgId}/policies/new`}>
          <Button>{t('createFirstPolicy')}</Button>
        </Link>
      </CardContent>
    </Card>
  );
}

export function NoResults({ hasFilters }: { hasFilters: boolean }) {
  const t = useTranslations('policies');

  return (
    <Card className="w-full">
      <CardContent className="flex flex-col items-center justify-center p-6 text-center">
        <FileText className="text-muted-foreground mb-4 h-12 w-12" />
        <h3 className="mb-2 text-lg font-semibold">{t('noResultsFound')}</h3>
        <p className="text-muted-foreground">{t('tryAnotherSearch')}</p>
      </CardContent>
    </Card>
  );
}
