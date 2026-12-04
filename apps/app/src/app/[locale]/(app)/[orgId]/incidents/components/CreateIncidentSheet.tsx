'use client';

import { api } from '@/lib/api-client';
import { useRouter } from '@/i18n/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;

const CATEGORIES = [
  ['cyber_attack', 'cyberAttack'],
  ['system_failure', 'systemFailure'],
  ['data_breach', 'dataBreach'],
  ['third_party', 'thirdParty'],
  ['human_error', 'humanError'],
  ['natural_disaster', 'naturalDisaster'],
  ['other', 'other'],
] as const;

/** Sentinel for "no vendor". Radix Select rejects an empty string value. */
const NO_VENDOR = 'none';

const createIncidentSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  severity: z.enum(SEVERITIES),
  category: z.enum(CATEGORIES.map(([value]) => value) as unknown as [string, ...string[]]),
  affectedServices: z.string().optional(),
  detectedAt: z.string().optional(),
  relatedVendorId: z.string().optional(),
});

type CreateIncidentValues = z.infer<typeof createIncidentSchema>;

interface CreateIncidentSheetProps {
  orgId: string;
  /** Vendors of the organization, for the vendor picker. */
  vendors: { id: string; name: string }[];
}

export function CreateIncidentSheet({ orgId, vendors }: CreateIncidentSheetProps) {
  const t = useTranslations('incidentManagement');
  const tc = useTranslations('common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<CreateIncidentValues>({
    resolver: zodResolver(createIncidentSchema),
    defaultValues: {
      title: '',
      description: '',
      severity: 'medium',
      category: 'cyber_attack',
      affectedServices: '',
      detectedAt: '',
      relatedVendorId: NO_VENDOR,
    },
  });

  const onSubmit = async (values: CreateIncidentValues) => {
    setLoading(true);
    try {
      const res = await api.post(
        '/v1/incidents',
        {
          title: values.title,
          description: values.description,
          severity: values.severity,
          category: values.category,
          affectedServices: values.affectedServices || undefined,
          detectedAt: values.detectedAt || undefined,
          // The DB and the API always accepted this. Only the form was missing.
          relatedVendorId:
            values.relatedVendorId && values.relatedVendorId !== NO_VENDOR
              ? values.relatedVendorId
              : undefined,
        },
        orgId,
      );

      if (res.error || res.status >= 400) {
        toast.error(res.error ?? t('createFailed'));
        return;
      }

      toast.success(t('createSuccess'));
      form.reset();
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('createFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>{t('create')}</Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('create')}</SheetTitle>
          </SheetHeader>

          <SheetBody>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('titleLabel')}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t('titlePlaceholder')} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('descriptionLabel')}</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={4} placeholder={t('descriptionPlaceholder')} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="severity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('severity')}</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {SEVERITIES.map((severity) => (
                              <SelectItem key={severity} value={severity}>
                                {t(`severityLevels.${severity}`)}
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
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('category')}</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CATEGORIES.map(([value, key]) => (
                              <SelectItem key={value} value={value}>
                                {t(`categories.${key}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="relatedVendorId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('relatedVendor')}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger disabled={vendors.length === 0}>
                            <SelectValue>
                              {vendors.find((vendor) => vendor.id === field.value)?.name ??
                                t('noVendor')}
                            </SelectValue>
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_VENDOR}>{t('noVendor')}</SelectItem>
                          {vendors.map((vendor) => (
                            <SelectItem key={vendor.id} value={vendor.id}>
                              {vendor.name}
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
                  name="affectedServices"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('affectedServices')}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t('affectedServicesPlaceholder')} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="detectedAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('detectedAt')}</FormLabel>
                      <FormControl>
                        <Input {...field} type="datetime-local" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex gap-3 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setOpen(false)}
                  >
                    {tc('cancel')}
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading ? t('creating') : t('create')}
                  </Button>
                </div>
              </form>
            </Form>
          </SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}
