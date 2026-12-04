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
import { Form } from '@matproof/ui/form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { FrameworkInstanceWithControls } from '../../types';
import { deleteFrameworkAction } from '../actions/delete-framework';

const formSchema = z.object({
  comment: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface FrameworkDeleteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  frameworkInstance: FrameworkInstanceWithControls;
}

export function FrameworkDeleteDialog({
  isOpen,
  onClose,
  frameworkInstance,
}: FrameworkDeleteDialogProps) {
  const t = useTranslations('frameworks');
  const tc = useTranslations('common');
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      comment: '',
    },
  });

  const deleteFramework = useAction(deleteFrameworkAction, {
    onSuccess: () => {
      toast.info(t('frameworkDeletedRedirecting'));
      onClose();
      router.push(`/${frameworkInstance.organizationId}/frameworks`);
    },
    onError: () => {
      toast.error(t('failedToDeleteFramework'));
      setIsSubmitting(false);
    },
  });

  const handleSubmit = async (values: FormValues) => {
    setIsSubmitting(true);
    deleteFramework.execute({
      id: frameworkInstance.id,
      entityId: frameworkInstance.id,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('deleteFrameworkTitle')}</DialogTitle>
          <DialogDescription>
            {t('deleteFrameworkDescription')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                {tc('cancel')}
              </Button>
              <Button type="submit" variant="destructive" disabled={isSubmitting} className="gap-2">
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {t('deleting')}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Trash2 className="h-3 w-3" />
                    {tc('delete')}
                  </span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
