'use client';

import { deleteOrganizationAction } from '@/actions/organization/delete-organization-action';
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
import { redirect } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

interface Props {
  organizationId: string;
  locale: string;
}

/**
 * Skip the 30-day grace period and execute the hardened
 * `deleteOrganizationAction` immediately. Reuses PR #150 (owner check,
 * Stripe cancel, audit log) — this button is just a different entry path
 * for the same action.
 */
export function DeleteNowButton({ organizationId, locale }: Props) {
  const t = useTranslations('billing');
  const tt = useTranslations('toasts');
  const [confirmation, setConfirmation] = useState('');
  const inFlightRef = useRef(false);

  const action = useAction(deleteOrganizationAction, {
    onSuccess: ({ data }) => {
      inFlightRef.current = false;
      if (data?.success) {
        toast.success(tt('organizationDeleted'));
        redirect(`/${locale}`);
        return;
      }
      toast.error(data?.error ?? tt('organizationDeleteError'));
    },
    onError: () => {
      inFlightRef.current = false;
      toast.error(tt('organizationDeleteError'));
    },
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">{t('closeAccountStep3DeleteNowButton')}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('closeAccountStep3DeleteNowButton')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('closeAccountStep2ConfirmList2', { date: 'today' })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-2 flex flex-col gap-2">
          <Label htmlFor="delete-now-confirm">
            {t('closeAccountDeleteNowConfirmLabel')}
          </Label>
          <Input
            id="delete-now-confirm"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>{t('closeAccountStep2BackButton')}</AlertDialogCancel>
          <AlertDialogAction
            disabled={
              confirmation !== 'delete everything' || action.status === 'executing'
            }
            onClick={() => {
              if (inFlightRef.current) return;
              inFlightRef.current = true;
              action.execute({
                id: organizationId,
                organizationId,
                confirmation: 'delete',
              });
            }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {action.status === 'executing' && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('closeAccountStep3DeleteNowButton')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
