import { useDenyAccessRequest } from '@/hooks/use-access-requests';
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
import { Textarea } from '@matproof/ui/textarea';
import { useForm } from '@tanstack/react-form';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import * as z from 'zod';

// Note: validation message is overridden in the form validators with translated string
const denySchema = z.object({
  reason: z.string().min(1),
});

export function DenyDialog({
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
  const { mutateAsync: denyRequest } = useDenyAccessRequest(orgId);

  const form = useForm({
    defaultValues: {
      reason: '',
    },
    validators: {
      onChange: denySchema,
    },
    onSubmit: async ({ value }) => {
      toast.promise(denyRequest({ requestId, reason: value.reason }), {
        loading: t('denying'),
        success: () => {
          onClose();
          return t('requestDenied');
        },
        error: t('failedToDenyRequest'),
      });
    },
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
          className="flex flex-col gap-1"
        >
          <DialogHeader>
            <DialogTitle>{t('denyAccessRequest')}</DialogTitle>
            <DialogDescription>{t('provideReasonForDenying')}</DialogDescription>
          </DialogHeader>
          <form.Field name="reason">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="reason">{t('reason')}</FieldLabel>
                  <Textarea
                    id="reason"
                    name={field.name}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={isInvalid}
                    placeholder={t('reasonForDenialPlaceholder')}
                    rows={4}
                    className="resize-none"
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>
          <DialogFooter className="gap-1">
            <Button variant="outline" type="button" onClick={onClose}>
              {tc('cancel')}
            </Button>
            <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
              {([canSubmit, isSubmitting]) => (
                <Button variant="destructive" type="submit" disabled={!canSubmit || isSubmitting}>
                  {isSubmitting ? t('denying') : t('denyRequest')}
                </Button>
              )}
            </form.Subscribe>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
