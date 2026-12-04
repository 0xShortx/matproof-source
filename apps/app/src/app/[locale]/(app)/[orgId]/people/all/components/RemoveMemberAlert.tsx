'use client';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@matproof/ui/alert-dialog';
import { Button } from '@matproof/ui/button';
import { useTranslations } from 'next-intl';

interface RemoveMemberAlertProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberName: string;
  onRemove: () => void;
  isRemoving: boolean;
}

export function RemoveMemberAlert({
  open,
  onOpenChange,
  memberName,
  onRemove,
  isRemoving,
}: RemoveMemberAlertProps) {
  const t = useTranslations('people');
  const tc = useTranslations('common');
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('removeTeamMemberTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('removeTeamMemberDescription', { name: memberName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{tc('cancel')}</AlertDialogCancel>
          <Button variant="destructive" onClick={onRemove} disabled={isRemoving}>
            {t('removeMember')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
