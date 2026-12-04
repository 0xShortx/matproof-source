'use client';

import { seedRopaFromDpiaAction } from '@/actions/ropa/seed-from-dpia';
import { Button } from '@matproof/ui/button';
import { Loader2, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { toast } from 'sonner';

export function RopaSeedButton() {
  const t = useTranslations('privacy.ropa');

  const seed = useAction(seedRopaFromDpiaAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      if (data.skipped) {
        toast.info(data.message);
      } else {
        toast.success(t('seedSuccess', { count: data.seeded }));
      }
    },
    onError: () => toast.error(t('seedError')),
  });

  return (
    <Button size="sm" onClick={() => seed.execute({})} disabled={seed.isExecuting}>
      {seed.isExecuting ? (
        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
      ) : (
        <Sparkles className="mr-1.5 h-4 w-4" />
      )}
      {t('seedButton')}
    </Button>
  );
}
