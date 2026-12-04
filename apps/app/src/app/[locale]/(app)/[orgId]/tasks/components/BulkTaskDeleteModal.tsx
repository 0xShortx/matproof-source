'use client';

import { apiClient } from '@/lib/api-client';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

interface BulkTaskDeleteModalProps {
  open: boolean;
  selectedTaskIds: string[];
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function BulkTaskDeleteModal({
  open,
  onOpenChange,
  selectedTaskIds,
  onSuccess,
}: BulkTaskDeleteModalProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const router = useRouter();
  const params = useParams<{ orgId: string }>();
  const orgIdParam = Array.isArray(params.orgId) ? params.orgId[0] : params.orgId;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedCount = selectedTaskIds.length;
  const isSingular = selectedCount === 1;

  const handleDelete = async () => {
    if (!orgIdParam || selectedTaskIds.length === 0) {
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        taskIds: selectedTaskIds,
      };

      const response = await apiClient.delete<{ deletedCount: number }>(
        '/v1/tasks/bulk',
        orgIdParam,
        payload,
      );

      if (response.error) {
        throw new Error(response.error);
      }

      const deletedCount = response.data?.deletedCount ?? selectedTaskIds.length;
      toast.success(t('deletedTasks', { count: deletedCount }));
      onSuccess?.();
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      console.error('Failed to bulk delete tasks', error);
      const message = error instanceof Error ? error.message : t('failedToDeleteTasks');
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('deleteTasks')}</DialogTitle>
          <DialogDescription>
            {t('confirmDeleteTasks', { count: selectedCount })}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : tc('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
