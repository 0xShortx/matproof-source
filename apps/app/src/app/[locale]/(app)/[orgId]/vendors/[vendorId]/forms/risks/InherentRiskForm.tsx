'use client';

import { updateVendorInherentRisk } from '@/app/[locale]/(app)/[orgId]/vendors/[vendorId]/actions/update-vendor-inherent-risk';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@matproof/ui/form';
import { Impact, Likelihood } from '@db';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@matproof/ui/button';
import { Stack } from '@matproof/ui';
import { Select, SelectItem } from '@matproof/ui';
import { useQueryState } from 'nuqs';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

const formSchema = z.object({
  inherentProbability: z.nativeEnum(Likelihood),
  inherentImpact: z.nativeEnum(Impact),
});

type FormValues = z.infer<typeof formSchema>;

interface InherentRiskFormProps {
  vendorId: string;
  initialProbability?: Likelihood;
  initialImpact?: Impact;
}

export function InherentRiskForm({
  vendorId,
  initialProbability = Likelihood.very_unlikely,
  initialImpact = Impact.insignificant,
}: InherentRiskFormProps) {
  const t = useTranslations('vendors');
  const tc = useTranslations('common');
  const [_, setOpen] = useQueryState('inherent-risk-sheet');

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      inherentProbability: initialProbability,
      inherentImpact: initialImpact,
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      await updateVendorInherentRisk({
        vendorId,
        inherentProbability: values.inherentProbability,
        inherentImpact: values.inherentImpact,
      });

      toast.success(t('inherentRiskUpdated'));
      setOpen(null);
    } catch (error) {
      console.error('Error submitting form:', error);
      toast.error(tc('unexpectedError'));
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <Stack gap="4">
          <FormField
            control={form.control}
            name="inherentProbability"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inherentProbability')}</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectItem value={Likelihood.very_likely}>{tc('veryLikely')}</SelectItem>
                    <SelectItem value={Likelihood.likely}>{tc('likely')}</SelectItem>
                    <SelectItem value={Likelihood.possible}>{tc('possible')}</SelectItem>
                    <SelectItem value={Likelihood.unlikely}>{tc('unlikely')}</SelectItem>
                    <SelectItem value={Likelihood.very_unlikely}>{tc('veryUnlikely')}</SelectItem>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="inherentImpact"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('inherentImpact')}</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectItem value={Impact.insignificant}>{tc('insignificant')}</SelectItem>
                    <SelectItem value={Impact.minor}>{tc('minor')}</SelectItem>
                    <SelectItem value={Impact.moderate}>{tc('moderate')}</SelectItem>
                    <SelectItem value={Impact.major}>{tc('major')}</SelectItem>
                    <SelectItem value={Impact.severe}>{tc('severe')}</SelectItem>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-end pt-4">
            <Button type="submit">{tc('save')}</Button>
          </div>
        </Stack>
      </form>
    </Form>
  );
}
