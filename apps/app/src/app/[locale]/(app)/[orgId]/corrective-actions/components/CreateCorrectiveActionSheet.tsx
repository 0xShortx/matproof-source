'use client';

import { createCorrectiveActionAction } from '@/actions/corrective-actions/create-corrective-action-action';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { useMediaQuery } from '@matproof/ui/hooks';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Textarea,
} from '@matproof/ui';
import { ArrowRight } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const createCAPSchema = z.object({
  title: z.string().min(1, 'Title is required').max(300),
  description: z.string().optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']),
  rootCause: z.string().optional(),
  plannedAction: z.string().min(1, 'Planned action is required'),
  dueDate: z.string().optional(),
});

const priorityLabels: Record<string, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

interface CreateCorrectiveActionSheetProps {
  findingId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCorrectiveActionSheet({
  findingId,
  open,
  onOpenChange,
}: CreateCorrectiveActionSheetProps) {
  const t = useTranslations('incidentManagement');
  const tc = useTranslations('common');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();

  const createCAP = useAction(createCorrectiveActionAction, {
    onSuccess: () => {
      toast.success(t('correctiveActionCreated'));
      onOpenChange(false);
      form.reset();
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || t('failedToCreateCorrectiveAction'));
    },
  });

  const form = useForm<z.infer<typeof createCAPSchema>>({
    resolver: zodResolver(createCAPSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      rootCause: '',
      plannedAction: '',
      dueDate: '',
    },
  });

  const onSubmit = useCallback(
    (data: z.infer<typeof createCAPSchema>) => {
      createCAP.execute({ ...data, findingId });
    },
    [createCAP, findingId],
  );

  const capForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{tc('title')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="e.g., Implement MFA for admin accounts"
                  autoCorrect="off"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('descriptionOptional')}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder="Describe the corrective action..."
                  rows={3}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="priority"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('priority')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue>
                    {priorityLabels[field.value] || t('selectPriority')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="rootCause"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('rootCauseOptional')}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder="What caused this finding..."
                  rows={2}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="plannedAction"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('plannedAction')}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder="What actions will be taken to remediate..."
                  rows={3}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="dueDate"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('dueDateOptional')}</FormLabel>
              <FormControl>
                <Input {...field} type="date" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={createCAP.status === 'executing'}
            loading={createCAP.status === 'executing'}
          >
            {t('createAction')}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );

  if (isDesktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('createCorrectiveAction')}</SheetTitle>
          </SheetHeader>
          <SheetBody>{capForm}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('createCorrectiveAction')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">{capForm}</div>
      </DrawerContent>
    </Drawer>
  );
}
