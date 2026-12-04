'use client';

import { createAuditPlanAction } from '@/actions/audit-programs/create-audit-plan-action';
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
import { optionalDateString, withDateOrder, AUDIT_PLAN_DATE_RULES } from '@/lib/schemas/dates';
import { MIN_SENSIBLE_DATE_INPUT, MAX_SENSIBLE_DATE_INPUT } from '@matproof/utils/dates';

const createAuditPlanSchema = withDateOrder(
  z.object({
    name: z.string().min(1, 'Name is required').max(200),
    description: z.string().optional(),
    // Real-world audit cycle position. Distinct from the lifecycle
    // status (draft / planning / fieldwork / etc.) — this captures
    // what KIND of audit it is. Optional for free-form internal audits.
    auditType: z
      .enum([
        'stage_1_documentation',
        'stage_2_certification',
        'surveillance_year_1',
        'surveillance_year_2',
        'recertification',
        'internal',
        'readiness',
        'custom',
      ])
      .optional(),
    scope: z.string().optional(),
    objectives: z.string().optional(),
    methodology: z.string().optional(),
    startDate: optionalDateString(),
    endDate: optionalDateString(),
    fieldworkStart: optionalDateString(),
    fieldworkEnd: optionalDateString(),
  }),
  AUDIT_PLAN_DATE_RULES,
);

/**
 * Audit types, in the order the picker shows them. The labels come from
 * auditPrograms.auditTypes in the locale files; they were hardcoded English in
 * a six-locale app.
 */
const auditTypeKeys = [
  'stage_1_documentation',
  'stage_2_certification',
  'surveillance_year_1',
  'surveillance_year_2',
  'recertification',
  'internal',
  'readiness',
  'custom',
] as const;

interface CreateAuditPlanSheetProps {
  programId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateAuditPlanSheet({ programId, open, onOpenChange }: CreateAuditPlanSheetProps) {
  const t = useTranslations('auditPrograms');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const router = useRouter();

  const createAuditPlan = useAction(createAuditPlanAction, {
    onSuccess: () => {
      toast.success(t('auditPlanCreated'));
      onOpenChange(false);
      form.reset();
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || t('failedToCreateAuditPlan'));
    },
  });

  const form = useForm<z.infer<typeof createAuditPlanSchema>>({
    resolver: zodResolver(createAuditPlanSchema),
    defaultValues: {
      name: '',
      description: '',
      scope: '',
      objectives: '',
      methodology: '',
      startDate: '',
      endDate: '',
      fieldworkStart: '',
      fieldworkEnd: '',
    },
  });

  const onSubmit = useCallback(
    (data: z.infer<typeof createAuditPlanSchema>) => {
      createAuditPlan.execute({ ...data, programId });
    },
    [createAuditPlan, programId],
  );

  const planForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('planName')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="e.g., Q1 2026 DORA Compliance Audit"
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
                <Textarea {...field} placeholder="Describe the audit plan..." rows={3} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="auditType"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>
                Audit Type
                <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>
              </FormLabel>
              <Select
                value={field.value ?? undefined}
                onValueChange={(v) => field.onChange(v || undefined)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('auditTypePlaceholder')}>
                    {field.value ? t(`auditTypes.${field.value}`) : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {auditTypeKeys.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t(`auditTypes.${key}`)}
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
          name="scope"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('scopeOptional')}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder="Define the scope of this audit plan..."
                  rows={3}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="objectives"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('objectivesOptional')}</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="List the objectives for this audit..." rows={3} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="methodology"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('methodologyOptional')}</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="Describe the audit methodology..." rows={3} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('startDate')}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="date"
                    min={MIN_SENSIBLE_DATE_INPUT}
                    max={MAX_SENSIBLE_DATE_INPUT}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('endDate')}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="date"
                    min={MIN_SENSIBLE_DATE_INPUT}
                    max={MAX_SENSIBLE_DATE_INPUT}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="fieldworkStart"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fieldworkStart')}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="date"
                    min={MIN_SENSIBLE_DATE_INPUT}
                    max={MAX_SENSIBLE_DATE_INPUT}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="fieldworkEnd"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('fieldworkEnd')}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="date"
                    min={MIN_SENSIBLE_DATE_INPUT}
                    max={MAX_SENSIBLE_DATE_INPUT}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={createAuditPlan.status === 'executing'}
            loading={createAuditPlan.status === 'executing'}
          >
            {t('createPlan')}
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
            <SheetTitle>{t('createAuditPlan')}</SheetTitle>
          </SheetHeader>
          <SheetBody>{planForm}</SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{t('createAuditPlan')}</DrawerTitle>
        </DrawerHeader>
        <div className="p-4">{planForm}</div>
      </DrawerContent>
    </Drawer>
  );
}
