'use client';

import { requestClosureAction } from '@/actions/billing/request-closure-action';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
} from '@matproof/ui';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

interface Props {
  organizationId: string;
  locale: string;
}

export function CloseAccountWizard({ organizationId, locale }: Props) {
  const t = useTranslations('billing');
  const [confirmation, setConfirmation] = useState('');

  // Estimate the deletion date in the UI for the confirmation copy. The
  // server is authoritative (uses its own clock) — this is just a preview.
  const previewDate = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000,
  ).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const action = useAction(requestClosureAction, {
    onSuccess: ({ data }) => {
      if (data?.success && data.url) {
        // Redirect to Stripe Customer Portal. The portal's return_url points
        // back to /settings/billing/close/scheduled, where step 3 lives.
        window.location.href = data.url;
        return;
      }
      toast.error(data?.error ?? 'Could not start closure');
    },
    onError: () => toast.error('Could not start closure'),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">{t('closeAccountStep1OptionBCloseCta')}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('closeAccountStep2ConfirmTitle')}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <ul className="mt-2 ml-4 list-disc space-y-2 text-sm">
              <li>{t('closeAccountStep2ConfirmList1')}</li>
              <li>{t('closeAccountStep2ConfirmList2', { date: previewDate })}</li>
              <li>{t('closeAccountStep2ConfirmList3')}</li>
              <li>{t('closeAccountStep2ConfirmList4')}</li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-2 flex flex-col gap-2">
          <Label htmlFor="closure-confirm">{t('closeAccountStep2ConfirmLabel')}</Label>
          <Input
            id="closure-confirm"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>{t('closeAccountStep2BackButton')}</AlertDialogCancel>
          <AlertDialogAction
            disabled={confirmation !== 'close' || action.status === 'executing'}
            onClick={() => {
              const returnUrl = `${window.location.origin}/${locale}/${organizationId}/settings/billing/close/scheduled`;
              action.execute({
                organizationId,
                confirmation: 'close',
                returnUrl,
              });
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {action.status === 'executing' && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('closeAccountStep2ContinueButton')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
