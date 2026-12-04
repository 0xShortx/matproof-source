'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Text,
} from '@matproof/ui';
import { useTranslations } from 'next-intl';
import type { SyncHistoryItem } from '@/types/framework-versioning';

interface RollbackConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: SyncHistoryItem | null;
  isRollingBack: boolean;
  onConfirm: () => void;
}

export function RollbackConfirmDialog({
  open,
  onOpenChange,
  item,
  isRollingBack,
  onConfirm,
}: RollbackConfirmDialogProps) {
  const t = useTranslations('frameworkVersioning');
  if (!item) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('rollbackTo', { version: item.fromVersion.version })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('rollbackDescription', {
              from: item.fromVersion.version,
              to: item.toVersion.version,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <Text size="sm" variant="muted">
          {t('rollbackBlockedNote')}
        </Text>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRollingBack}>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isRollingBack}>
            {isRollingBack ? t('rollingBack') : t('confirmRollback')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
