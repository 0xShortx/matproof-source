'use client';

import { cancelClosureAction } from '@/actions/billing/cancel-closure-action';
import { Button } from '@matproof/ui';
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export function KeepAccountButton({ organizationId }: { organizationId: string }) {
  const t = useTranslations('billing');
  const router = useRouter();

  const action = useAction(cancelClosureAction, {
    onSuccess: ({ data }) => {
      if (data?.success) {
        toast.success(t('closeAccountKeepConfirmTitle'));
        router.push(`/${organizationId}/settings/billing`);
        return;
      }
      toast.error(data?.error ?? 'Could not cancel closure');
    },
    onError: () => toast.error('Could not cancel closure'),
  });

  return (
    <Button
      onClick={() => action.execute({ organizationId })}
      disabled={action.status === 'executing'}
    >
      {action.status === 'executing' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {t('closeAccountStep3KeepButton')}
    </Button>
  );
}
