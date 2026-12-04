'use client';

import {
  useFindingActions,
  FINDING_TYPE_FRAMEWORK_OPTIONS,
  FINDING_TYPE_LABELS,
} from '@/hooks/use-findings-api';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { useMediaQuery } from '@matproof/ui/hooks';
import { FindingScope, FindingType } from '@db';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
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
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const SCOPE_OPTIONS: { value: FindingScope; labelKey: string }[] = [
  { value: FindingScope.people, labelKey: 'scopePeople' },
  { value: FindingScope.people_tasks, labelKey: 'scopePeopleTasks' },
  { value: FindingScope.people_devices, labelKey: 'scopePeopleDevices' },
  { value: FindingScope.people_chart, labelKey: 'scopePeopleChart' },
];

const SEVERITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
  { value: 'informational', label: 'Informational' },
] as const;

const createSchema = z.object({
  scope: z.nativeEnum(FindingScope),
  type: z.nativeEnum(FindingType),
  content: z.string().min(1, { message: 'Finding content is required' }),
  severity: z.enum(['critical', 'high', 'medium', 'low', 'informational']),
});

interface CreatePeopleFindingSheetProps {
  defaultScope?: FindingScope;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function CreatePeopleFindingSheet({
  defaultScope = FindingScope.people,
  open,
  onOpenChange,
  onSuccess,
}: CreatePeopleFindingSheetProps) {
  const t = useTranslations('peopleFindings');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const supportedFindingTypes = new Set(Object.values(FindingType));
  const { createFinding } = useFindingActions();

  const form = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      scope: defaultScope,
      type: FindingType.soc2,
      content: '',
      severity: 'medium',
    },
  });

  const onSubmit = useCallback(
    async (data: z.infer<typeof createSchema>) => {
      setIsSubmitting(true);
      try {
        await createFinding({
          scope: data.scope,
          type: data.type,
          content: data.content,
          severity: data.severity,
        });
        toast.success(t('created'));
        onOpenChange(false);
        form.reset();
        onSuccess?.();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('createFailed'));
      } finally {
        setIsSubmitting(false);
      }
    },
    [createFinding, onOpenChange, form, onSuccess, t],
  );

  const findingForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="scope"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('scope')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue>
                    {t(SCOPE_OPTIONS.find((o) => o.value === field.value)?.labelKey ?? 'scopePeople')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SCOPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {t(opt.labelKey)}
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
          name="type"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('findingType')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  {FINDING_TYPE_LABELS[field.value as FindingType]}
                </SelectTrigger>
                <SelectContent>
                  {FINDING_TYPE_FRAMEWORK_OPTIONS.map(({ value, label }) => (
                    <SelectItem
                      key={value}
                      value={value}
                      disabled={!supportedFindingTypes.has(value as FindingType)}
                    >
                      {label}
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
          name="content"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('details')}</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder={t('detailsPlaceholder')} rows={6} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="severity"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('severity')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue>
                    {SEVERITY_OPTIONS.find((o) => o.value === field.value)?.label || 'Medium'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SEVERITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-4">
          <Button type="submit" disabled={isSubmitting} loading={isSubmitting}>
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
            <SheetTitle>{t('createTitle')}</SheetTitle>
          </SheetHeader>
          <SheetBody>{findingForm}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('createTitle')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">{findingForm}</div>
      </DrawerContent>
    </Drawer>
  );
}
