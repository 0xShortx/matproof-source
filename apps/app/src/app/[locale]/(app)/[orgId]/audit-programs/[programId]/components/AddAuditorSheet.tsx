'use client';

import { addAuditorAssignmentAction } from '@/actions/audit-programs/add-auditor-assignment-action';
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

const addAuditorSchema = z.object({
  memberId: z.string().min(1, 'Member is required'),
  role: z.enum(['lead_auditor', 'field_auditor', 'reviewer']),
  area: z.string().optional(),
  notes: z.string().optional(),
});

const roleLabels: Record<string, string> = {
  lead_auditor: 'Lead Auditor',
  field_auditor: 'Field Auditor',
  reviewer: 'Reviewer',
};

interface AddAuditorSheetProps {
  planId: string;
  members: Array<{ id: string; user?: { name?: string; email?: string } }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddAuditorSheet({ planId, members, open, onOpenChange }: AddAuditorSheetProps) {
  const t = useTranslations('auditPrograms');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();

  const addAuditor = useAction(addAuditorAssignmentAction, {
    onSuccess: () => {
      toast.success(t('auditorAssigned'));
      onOpenChange(false);
      form.reset();
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || t('failedToAssignAuditor'));
    },
  });

  const form = useForm<z.infer<typeof addAuditorSchema>>({
    resolver: zodResolver(addAuditorSchema),
    defaultValues: {
      memberId: '',
      role: 'field_auditor',
      area: '',
      notes: '',
    },
  });

  const onSubmit = useCallback(
    (data: z.infer<typeof addAuditorSchema>) => {
      addAuditor.execute({ ...data, planId });
    },
    [addAuditor, planId],
  );

  const auditorForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="memberId"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('teamMember')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder={t('selectMember')} />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.user?.name || m.user?.email || m.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('role')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue>
                    {roleLabels[field.value] || 'Select role'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="lead_auditor">{t('leadAuditor')}</SelectItem>
                  <SelectItem value="field_auditor">{t('fieldAuditor')}</SelectItem>
                  <SelectItem value="reviewer">{t('reviewer')}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="area"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('areaOptional')}</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., Access Controls, Network Security" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('notesOptional')}</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="Any additional notes..." rows={2} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={addAuditor.status === 'executing'}
            loading={addAuditor.status === 'executing'}
          >
            {t('assignAuditor')}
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
            <SheetTitle>{t('assignAuditor')}</SheetTitle>
          </SheetHeader>
          <SheetBody>{auditorForm}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('assignAuditor')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">{auditorForm}</div>
      </DrawerContent>
    </Drawer>
  );
}
