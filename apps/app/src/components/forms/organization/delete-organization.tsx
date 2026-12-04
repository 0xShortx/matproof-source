'use client';

import { deleteOrganizationAction } from '@/actions/organization/delete-organization-action';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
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
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { redirect } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

export function DeleteOrganization({
  organizationId,
  isOwner,
}: {
  organizationId: string;
  isOwner: boolean;
}) {
  const [value, setValue] = useState('');
  const inFlightRef = useRef(false);
  const t = useTranslations('settings');
  const tb = useTranslations('billing');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const deleteOrganization = useAction(deleteOrganizationAction, {
    onSuccess: ({ data }) => {
      inFlightRef.current = false;
      if (data?.success) {
        toast.success(tt('organizationDeleted'));
        redirect('/');
        return;
      }
      toast.error(data?.error ?? tt('organizationDeleteError'));
    },
    onError: () => {
      inFlightRef.current = false;
      toast.error(tt('organizationDeleteError'));
    },
  });

  // Only show delete organization section to the owner
  if (!isOwner) {
    return null;
  }

  return (
    <Card className="border-destructive border border-2">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>{t('deleteOrganization')}</CardTitle>
            <CardDescription>
              <div className="max-w-[600px]">
                {t('deleteOrganizationDescription')}
              </div>
              <div className="mt-3 max-w-[600px] text-xs">
                <a
                  href={`/${organizationId}/settings/billing/close`}
                  className="underline"
                >
                  {tb('closeAccountTitle')} →
                </a>
              </div>
            </CardDescription>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">{tc('delete')}</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('deleteConfirmTitle')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t('deleteConfirmDescription')}
                </AlertDialogDescription>
              </AlertDialogHeader>

              <div className="mt-2 flex flex-col gap-2">
                <Label htmlFor="confirm-delete">{t('deleteConfirmLabel')}</Label>
                <Input
                  id="confirm-delete"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </div>

              <AlertDialogFooter>
                <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (inFlightRef.current) return;
                    inFlightRef.current = true;
                    deleteOrganization.execute({
                      id: organizationId,
                      organizationId,
                      confirmation: 'delete',
                    });
                  }}
                  disabled={
                    value !== 'delete' || deleteOrganization.status === 'executing'
                  }
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleteOrganization.status === 'executing' ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : null}
                  {tc('delete')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardHeader>
      <CardContent />
    </Card>
  );
}
