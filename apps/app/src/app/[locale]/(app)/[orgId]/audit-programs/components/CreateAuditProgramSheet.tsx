'use client';

import { createAuditProgramAction } from '@/actions/audit-programs/create-audit-program-action';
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
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const createAuditProgramSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().optional(),
  year: z.number().int().min(2020).max(2100),
  frequency: z.enum(['annual', 'semi_annual', 'quarterly', 'one_time']),
});

export function CreateAuditProgramSheet() {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations('auditPrograms');

  const createAuditProgram = useAction(createAuditProgramAction, {
    onSuccess: () => {
      toast.success('Audit program created successfully');
      setOpen(false);
      form.reset();
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || 'Failed to create audit program');
    },
  });

  const form = useForm<z.infer<typeof createAuditProgramSchema>>({
    resolver: zodResolver(createAuditProgramSchema),
    defaultValues: {
      name: '',
      description: '',
      year: new Date().getFullYear(),
      frequency: 'annual',
    },
  });

  const onSubmit = useCallback(
    (data: z.infer<typeof createAuditProgramSchema>) => {
      createAuditProgram.execute(data);
    },
    [createAuditProgram],
  );

  const frequencyLabels: Record<string, string> = {
    annual: t('annual'),
    semi_annual: t('semiAnnual'),
    quarterly: t('quarterly'),
    one_time: t('oneTime'),
  };

  const programForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('programName')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder={t('programNamePlaceholder')}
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
                  placeholder={t('descriptionPlaceholder')}
                  rows={3}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="year"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('year')}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  min={2020}
                  max={2100}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="frequency"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('frequency')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue>
                    {frequencyLabels[field.value] || t('selectFrequency')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="annual">{t('annual')}</SelectItem>
                  <SelectItem value="semi_annual">{t('semiAnnual')}</SelectItem>
                  <SelectItem value="quarterly">{t('quarterly')}</SelectItem>
                  <SelectItem value="one_time">{t('oneTime')}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={createAuditProgram.status === 'executing'}
            loading={createAuditProgram.status === 'executing'}
          >
            {t('createProgram')}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );

  if (isDesktop) {
    return (
      <>
        <Button onClick={() => setOpen(true)}>{t('createProgram')}</Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>{t('create')}</SheetTitle>
            </SheetHeader>
            <SheetBody>{programForm}</SheetBody>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>{t('createProgram')}</Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t('create')}</DrawerTitle>
          </DrawerHeader>
          <div className="p-4">{programForm}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
