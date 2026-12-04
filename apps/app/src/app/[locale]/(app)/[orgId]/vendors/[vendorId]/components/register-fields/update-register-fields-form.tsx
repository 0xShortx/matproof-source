'use client';

import { Button } from '@matproof/ui/button';
import { Calendar } from '@matproof/ui/calendar';
import { cn } from '@matproof/ui/cn';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Input } from '@matproof/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@matproof/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { Switch } from '@matproof/ui/switch';
import { Textarea } from '@matproof/ui/textarea';
import type { ExitStrategyStatus, Vendor, VendorCriticality } from '@db';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { CalendarIcon, Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { updateRegisterFieldsSchema } from '../../actions/schema';
import { updateRegisterFieldsAction } from '../../actions/update-register-fields-action';

const CRITICALITY_OPTIONS: { value: VendorCriticality; labelKey: string }[] = [
  { value: 'critical', labelKey: 'criticalityCritical' },
  { value: 'important', labelKey: 'criticalityImportant' },
  { value: 'standard', labelKey: 'criticalityStandard' },
];

const EXIT_STRATEGY_OPTIONS: { value: ExitStrategyStatus; labelKey: string }[] = [
  { value: 'not_started', labelKey: 'exitNotStarted' },
  { value: 'in_progress', labelKey: 'exitInProgress' },
  { value: 'documented', labelKey: 'exitDocumented' },
  { value: 'tested', labelKey: 'exitTested' },
];

export function UpdateRegisterFieldsForm({ vendor }: { vendor: Vendor }) {
  const t = useTranslations('vendors');
  const tc = useTranslations('common');
  const updateAction = useAction(updateRegisterFieldsAction, {
    onSuccess: () => {
      toast.success(t('registerFieldsUpdated'));
    },
    onError: () => {
      toast.error(t('failedToUpdateRegisterFields'));
    },
  });

  const form = useForm<z.infer<typeof updateRegisterFieldsSchema>>({
    resolver: zodResolver(updateRegisterFieldsSchema),
    defaultValues: {
      id: vendor.id,
      criticality: vendor.criticality,
      contractStartDate: vendor.contractStartDate,
      contractEndDate: vendor.contractEndDate,
      servicesProvided: vendor.servicesProvided ?? '',
      dataProcessingCountry: vendor.dataProcessingCountry ?? '',
      hasSubOutsourcing: vendor.hasSubOutsourcing,
      subOutsourcingDetails: vendor.subOutsourcingDetails ?? '',
      exitStrategyStatus: vendor.exitStrategyStatus,
      hasAuditRights: vendor.hasAuditRights,
      providerCountry: vendor.providerCountry ?? '',
      leiCode: vendor.leiCode ?? '',
    },
  });

  const hasSubOutsourcing = form.watch('hasSubOutsourcing');

  const onSubmit = (data: z.infer<typeof updateRegisterFieldsSchema>) => {
    updateAction.execute({
      ...data,
      servicesProvided: data.servicesProvided || null,
      dataProcessingCountry: data.dataProcessingCountry || null,
      subOutsourcingDetails: data.hasSubOutsourcing ? (data.subOutsourcingDetails || null) : null,
      providerCountry: data.providerCountry || null,
      leiCode: data.leiCode || null,
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="criticality"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('criticality')}</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('selectCriticality')} />
                    </SelectTrigger>
                    <SelectContent>
                      {CRITICALITY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {t(opt.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="exitStrategyStatus"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('exitStrategyStatus')}</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('selectStatus')} />
                    </SelectTrigger>
                    <SelectContent>
                      {EXIT_STRATEGY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {t(opt.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="contractStartDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('contractStartDate')}</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full pl-3 text-left font-normal',
                          !field.value && 'text-muted-foreground',
                        )}
                      >
                        {field.value ? format(field.value, 'PPP') : tc('selectDate')}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value ?? undefined}
                      onSelect={field.onChange}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="contractEndDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('contractEndDate')}</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full pl-3 text-left font-normal',
                          !field.value && 'text-muted-foreground',
                        )}
                      >
                        {field.value ? format(field.value, 'PPP') : tc('selectDate')}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value ?? undefined}
                      onSelect={field.onChange}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="providerCountry"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('providerCountry')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('providerCountryPlaceholder')} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormDescription>{t('providerCountryDescription')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="dataProcessingCountry"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('dataProcessingCountry')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('dataProcessingCountryPlaceholder')} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormDescription>{t('dataProcessingCountryDescription')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="leiCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('leiCode')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('leiCodePlaceholder')} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormDescription>{t('leiCodeDescription')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="servicesProvided"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('ictServicesProvided')}</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={t('ictServicesPlaceholder')}
                  rows={3}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="hasAuditRights"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('auditRights')}</FormLabel>
                  <FormDescription>{t('auditRightsDescription')}</FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="hasSubOutsourcing"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('subOutsourcing')}</FormLabel>
                  <FormDescription>{t('subOutsourcingDescription')}</FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        {hasSubOutsourcing && (
          <FormField
            control={form.control}
            name="subOutsourcingDetails"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('subOutsourcingDetails')}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t('subOutsourcingDetailsPlaceholder')}
                    rows={3}
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={updateAction.status === 'executing'}>
            {updateAction.status === 'executing' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              tc('save')
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
