'use client';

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
import { zodResolver } from '@hookform/resolvers/zod';
import type { TaskFrequency } from '@db';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { SchedulePicker } from '@/components/schedule-picker';
import type { BrowserAutomation } from '../../hooks/types';
import type { BrowserConnection } from '../../hooks/useBrowserConnections';
import { ConnectionPicker } from './ConnectionPicker';

const automationConfigSchema = z.object({
  name: z.string().trim().min(1, { message: 'nameRequired' }),
  targetUrl: z.string().trim().url({ message: 'startingUrlInvalid' }),
  instruction: z.string().trim().min(1, { message: 'instructionRequired' }),
  evaluationCriteria: z.string().trim().optional(),
  scheduleFrequency: z.enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']),
  // null is meaningful: the automation runs in the shared browser rather than
  // through a signed-in vendor session.
  profileId: z.string().nullable().optional(),
});

type AutomationConfigFormData = z.infer<typeof automationConfigSchema>;

interface BrowserAutomationConfigDialogProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialValues?: Pick<
    BrowserAutomation,
    'id' | 'name' | 'targetUrl' | 'instruction' | 'evaluationCriteria'
  > & { scheduleFrequency?: TaskFrequency; profileId?: string | null };
  isSaving: boolean;
  connections: BrowserConnection[];
  onClose: () => void;
  onCreate: (data: AutomationConfigFormData) => Promise<boolean>;
  onUpdate: (args: { automationId: string; input: AutomationConfigFormData }) => Promise<boolean>;
}

export function BrowserAutomationConfigDialog({
  isOpen,
  mode,
  initialValues,
  isSaving,
  connections,
  onClose,
  onCreate,
  onUpdate,
}: BrowserAutomationConfigDialogProps) {
  const t = useTranslations('evidence');
  const tc = useTranslations('common');
  const tSchedule = useTranslations('automations.schedule');
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<AutomationConfigFormData>({
    resolver: zodResolver(automationConfigSchema),
    defaultValues: {
      name: '',
      profileId: null,
      targetUrl: '',
      instruction: '',
      evaluationCriteria: '',
      scheduleFrequency: 'daily',
    },
  });

  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'edit' && initialValues) {
      reset({
        name: initialValues.name ?? '',
        targetUrl: initialValues.targetUrl ?? '',
        instruction: initialValues.instruction ?? '',
        evaluationCriteria: initialValues.evaluationCriteria ?? '',
        scheduleFrequency: initialValues.scheduleFrequency ?? 'daily',
        profileId: initialValues.profileId ?? null,
      });
      return;
    }

    reset({
      name: '',
      profileId: null,
      targetUrl: '',
      instruction: '',
      evaluationCriteria: '',
      scheduleFrequency: 'daily',
    });
  }, [isOpen, mode, initialValues, reset]);

  const handleClose = () => {
    reset({
      name: '',
      targetUrl: '',
      instruction: '',
      evaluationCriteria: '',
      scheduleFrequency: 'daily',
    });
    onClose();
  };

  const handleSave = async (data: AutomationConfigFormData) => {
    const normalized = automationConfigSchema.parse(data);

    if (mode === 'edit') {
      if (!initialValues?.id) return false;
      const ok = await onUpdate({ automationId: initialValues.id, input: normalized });
      if (ok) handleClose();
      return ok;
    }

    const ok = await onCreate(normalized);
    if (ok) handleClose();
    return ok;
  };

  const title = mode === 'edit' ? t('editBrowserAutomation') : t('createBrowserAutomation');
  const description =
    mode === 'edit'
      ? t('editBrowserAutomationDescription')
      : t('createBrowserAutomationDescription');
  const submitLabel = mode === 'edit' ? tc('saveChanges') : t('createAutomation');

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleSave)} className="flex flex-col gap-4 py-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="automation-name">{tc('name')}</Label>
            <Input
              id="automation-name"
              placeholder="e.g., GitHub Branch Protection"
              {...register('name')}
            />
            {errors.name?.message && (
              <p className="text-sm text-destructive">{t(errors.name.message)}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="automation-target-url">{t('startingUrl')}</Label>
            <Input
              id="automation-target-url"
              placeholder="https://github.com/owner/repo"
              {...register('targetUrl')}
            />
            {errors.targetUrl?.message ? (
              <p className="text-sm text-destructive">{t(errors.targetUrl.message)}</p>
            ) : (
              <p className="text-xs text-muted-foreground">{t('startingUrlDescription')}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="automation-instruction">{t('navigationInstruction')}</Label>
            <Textarea
              id="automation-instruction"
              placeholder="Navigate to Settings, then click on Branches to view branch protection rules"
              {...register('instruction')}
              rows={3}
            />
            {errors.instruction?.message ? (
              <p className="text-sm text-destructive">{t(errors.instruction.message)}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t('navigationInstructionDescription')}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label>{tSchedule('scheduleLabel')}</Label>
            <Controller
              control={control}
              name="scheduleFrequency"
              render={({ field }) => (
                <SchedulePicker value={field.value} onChange={field.onChange} disabled={isSaving} />
              )}
            />
          </div>

          <Controller
            control={control}
            name="profileId"
            render={({ field }) => (
              <ConnectionPicker
                connections={connections}
                value={field.value ?? null}
                onChange={field.onChange}
                disabled={isSaving}
              />
            )}
          />

          <div className="flex flex-col gap-2">
            <Label htmlFor="automation-evaluation-criteria">
              Evaluation Criteria{' '}
              <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <Textarea
              id="automation-evaluation-criteria"
              placeholder="Branch protection is enabled on the main branch, with at least one required reviewer"
              {...register('evaluationCriteria')}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              If set, each run checks the final page against this criteria and records a pass/fail
              verdict. Leave blank to only capture a screenshot.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSaving}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {tc('saving')}
                </>
              ) : (
                submitLabel
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
