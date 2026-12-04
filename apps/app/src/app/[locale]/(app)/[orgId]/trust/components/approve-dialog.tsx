import { useAccessRequest, useApproveAccessRequest } from '@/hooks/use-access-requests';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Field, FieldError, FieldLabel } from '@matproof/ui/field';
import { useForm } from '@tanstack/react-form';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { DurationPicker } from './duration-picker';

export function ApproveDialog({
  orgId,
  requestId,
  onClose,
}: {
  orgId: string;
  requestId: string;
  onClose: () => void;
}) {
  const t = useTranslations('trust');
  const tc = useTranslations('common');
  const { data } = useAccessRequest(orgId, requestId);
  const { mutateAsync: approveRequest } = useApproveAccessRequest(orgId);

  const form = useForm({
    defaultValues: {
      durationDays: data?.requestedDurationDays ?? 30,
    },
    onSubmit: async ({ value }) => {
      toast.promise(
        approveRequest({
          requestId,
          durationDays: value.durationDays,
        }),
        {
          loading: t('approving'),
          success: (response) => {
            onClose();
            return response?.message ?? t('requestApproved');
          },
          error: t('failedToApprove'),
        },
      );
    },
  });

  if (!data) return null;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
          className="flex flex-col gap-1"
        >
          <DialogHeader>
            <DialogTitle>{t('approveAccessRequest')}</DialogTitle>
            <DialogDescription>
              {t('approveDescription')}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <div className="text-sm font-medium text-muted-foreground">{t('name')}</div>
                <div>{data.name}</div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-sm font-medium text-muted-foreground">{t('email')}</div>
                <div>{data.email}</div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-sm font-medium text-muted-foreground">{t('company')}</div>
                <div>{data.company || '-'}</div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-sm font-medium text-muted-foreground">{t('jobTitle')}</div>
                <div>{data.jobTitle || '-'}</div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-sm font-medium text-muted-foreground">{t('purpose')}</div>
                <div>{data.purpose || '-'}</div>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <form.Field
                name="durationDays"
                validators={{
                  onChange: ({ value }) => {
                    if (value < 7) return t('minimumDays', { count: 7 });
                    if (value > 365) return t('maximumDays', { count: 365 });
                    return undefined;
                  },
                }}
              >
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="duration">{t('duration')}</FieldLabel>
                      <DurationPicker
                        value={field.state.value}
                        onChange={field.handleChange}
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
            </div>
          </div>
          <DialogFooter className="gap-1">
            <Button variant="outline" type="button" onClick={onClose}>
              {tc('cancel')}
            </Button>
            <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
              {([canSubmit, isSubmitting]) => (
                <Button type="submit" disabled={!canSubmit || isSubmitting}>
                  {isSubmitting ? t('approving') : t('approveAndSendNda')}
                </Button>
              )}
            </form.Subscribe>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
