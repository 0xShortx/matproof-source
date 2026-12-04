'use client';

import { api } from '@/lib/api-client';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Textarea } from '@matproof/ui/textarea';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useTaskAutomation } from '../hooks/use-task-automation';

interface EditNameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

interface EditDescriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

interface DeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function EditNameDialog({ open, onOpenChange, onSuccess }: EditNameDialogProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const { automation, mutate: mutateLocal } = useTaskAutomation();
  const { orgId, taskId, automationId } = useParams<{
    orgId: string;
    taskId: string;
    automationId: string;
  }>();

  // Use real automation ID when available
  const realAutomationId = automation?.id || automationId;

  const [name, setName] = useState(automation?.name || '');
  const [isSaving, setIsSaving] = useState(false);

  // Update local state when automation data changes
  useEffect(() => {
    setName(automation?.name || '');
  }, [automation?.name]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error(t('nameCannotBeEmpty'));
      return;
    }

    setIsSaving(true);
    try {
      const response = await api.patch(
        `/v1/tasks/${taskId}/automations/${realAutomationId}`,
        { name: name.trim() },
        orgId,
      );

      if (response.error) {
        throw new Error(response.error);
      }

      await mutateLocal(); // Refresh automation data in hook
      await onSuccess?.(); // Notify parent to refresh (e.g., overview page)
      onOpenChange(false);
      toast.success(t('automationNameUpdated'));
    } catch (error) {
      toast.error(t('failedToUpdateName'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('editAutomationName')}</DialogTitle>
          <DialogDescription>
            {t('editAutomationNameDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="automation-name">{t('automationName')}</Label>
            <Input
              id="automation-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('enterAutomationName')}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !name.trim()}>
            {isSaving ? tc('saving') : tc('saveChanges')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditDescriptionDialog({
  open,
  onOpenChange,
  onSuccess,
}: EditDescriptionDialogProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const { automation, mutate: mutateLocal } = useTaskAutomation();
  const { orgId, taskId, automationId } = useParams<{
    orgId: string;
    taskId: string;
    automationId: string;
  }>();
  // Use real automation ID when available
  const realAutomationId = automation?.id || automationId;

  const [description, setDescription] = useState(automation?.description || '');
  const [isSaving, setIsSaving] = useState(false);

  // Update local state when automation data changes
  useEffect(() => {
    setDescription(automation?.description || '');
  }, [automation?.description]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await api.patch(
        `/v1/tasks/${taskId}/automations/${realAutomationId}`,
        { description: description.trim() },
        orgId,
      );

      if (response.error) {
        throw new Error(response.error);
      }

      await mutateLocal(); // Refresh automation data in hook
      await onSuccess?.(); // Notify parent to refresh (e.g., overview page)
      onOpenChange(false);
      toast.success(t('automationDescriptionUpdated'));
    } catch (error) {
      toast.error(t('failedToUpdateDescription'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('editAutomationDescription')}</DialogTitle>
          <DialogDescription>
            {t('editAutomationDescriptionText')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="automation-description">{tc('description')}</Label>
            <Textarea
              id="automation-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('describeAutomationPlaceholder')}
              rows={4}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? tc('saving') : tc('saveChanges')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteAutomationDialog({ open, onOpenChange, onSuccess }: DeleteDialogProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const { automation } = useTaskAutomation();
  const { orgId, taskId, automationId } = useParams<{
    orgId: string;
    taskId: string;
    automationId: string;
  }>();
  const locale = useLocale();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await api.delete(`/v1/tasks/${taskId}/automations/${automationId}`, orgId);

      if (response.error) {
        throw new Error(response.error);
      }

      onOpenChange(false);
      toast.success(t('automationDeleted'));

      // Redirect back to task page after successful deletion
      window.location.href = `/${locale}/${orgId}/tasks/${taskId}`;
    } catch (error) {
      toast.error(t('failedToDeleteAutomation'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('deleteAutomation')}</DialogTitle>
          <DialogDescription>
            {t('deleteAutomationConfirmation', { name: automation?.name ?? '' })}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? t('deleting') : t('deleteAutomation')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
