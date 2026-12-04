'use client';

import { createAuditReportAction } from '@/actions/audit-reports/create-audit-report-action';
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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@matproof/ui';
import { ArrowRight } from '@matproof/ui/icons';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const createAuditReportSchema = z.object({
  title: z.string().min(1, 'Title is required').max(300),
  type: z.enum([
    'soc2_type1',
    'soc2_type2',
    'iso27001',
    'iso42001',
    'iso9001',
    'dora',
    'nis2',
    'gdpr',
    'hipaa',
    'pci_dss',
    'bafin_marisk',
    'nen_7510',
    'custom',
  ]),
  auditPeriodStart: z.string().optional(),
  auditPeriodEnd: z.string().optional(),
});

const reportTypeLabels: Record<string, string> = {
  soc2_type1: 'SOC 2 Type I',
  soc2_type2: 'SOC 2 Type II',
  iso27001: 'ISO 27001',
  iso42001: 'ISO 42001 (AI Management)',
  iso9001: 'ISO 9001 (Quality)',
  dora: 'DORA',
  nis2: 'NIS 2',
  gdpr: 'GDPR',
  hipaa: 'HIPAA',
  pci_dss: 'PCI DSS',
  bafin_marisk: 'BaFin MaRisk',
  nen_7510: 'NEN 7510',
  custom: 'Custom',
};

export function CreateAuditReportSheet() {
  const t = useTranslations('auditReports');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const createAuditReport = useAction(createAuditReportAction, {
    onSuccess: () => {
      toast.success(t('auditReportCreated'));
      setOpen(false);
      form.reset();
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || t('failedToCreateAuditReport'));
    },
  });

  const form = useForm<z.infer<typeof createAuditReportSchema>>({
    resolver: zodResolver(createAuditReportSchema),
    defaultValues: {
      title: '',
      type: 'dora',
      auditPeriodStart: '',
      auditPeriodEnd: '',
    },
  });

  const onSubmit = useCallback(
    (data: z.infer<typeof createAuditReportSchema>) => {
      createAuditReport.execute(data);
    },
    [createAuditReport],
  );

  const reportForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 w-full max-w-none">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('reportTitle')}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="e.g., DORA Compliance Assessment 2026"
                  autoCorrect="off"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem className="w-full">
              <FormLabel>{t('reportType')}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue>
                    {reportTypeLabels[field.value] || 'Select type'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Information Security</SelectLabel>
                    <SelectItem value="iso27001">ISO 27001</SelectItem>
                    <SelectItem value="soc2_type1">SOC 2 Type I</SelectItem>
                    <SelectItem value="soc2_type2">SOC 2 Type II</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>EU Regulation</SelectLabel>
                    <SelectItem value="dora">DORA</SelectItem>
                    <SelectItem value="nis2">NIS 2</SelectItem>
                    <SelectItem value="gdpr">GDPR</SelectItem>
                    <SelectItem value="bafin_marisk">BaFin MaRisk</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>Sector / Specialty</SelectLabel>
                    <SelectItem value="hipaa">HIPAA</SelectItem>
                    <SelectItem value="pci_dss">PCI DSS</SelectItem>
                    <SelectItem value="nen_7510">NEN 7510 (Healthcare)</SelectItem>
                    <SelectItem value="iso42001">ISO 42001 (AI Management)</SelectItem>
                    <SelectItem value="iso9001">ISO 9001 (Quality)</SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel>Other</SelectLabel>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="auditPeriodStart"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('auditPeriodStart')}</FormLabel>
                <FormControl>
                  <Input {...field} type="date" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="auditPeriodEnd"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('auditPeriodEnd')}</FormLabel>
                <FormControl>
                  <Input {...field} type="date" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            disabled={createAuditReport.status === 'executing'}
            loading={createAuditReport.status === 'executing'}
          >
            Create Report
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );

  if (isDesktop) {
    return (
      <>
        <Button onClick={() => setOpen(true)}>{t('createReport')}</Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>{t('createAuditReport')}</SheetTitle>
            </SheetHeader>
            <SheetBody>{reportForm}</SheetBody>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Create Report</Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t('createAuditReport')}</DrawerTitle>
          </DrawerHeader>
          <div className="p-4">{reportForm}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
