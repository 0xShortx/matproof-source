'use client';

import { updateOrganizationLeiCodeAction } from '@/actions/organization/update-organization-lei-code-action';
import { organizationLeiCodeSchema } from '@/actions/schema';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@matproof/ui/form';
import { Input } from '@matproof/ui/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

/**
 * The organization's own Legal Entity Identifier.
 *
 * This is the entity that files a BaFin or ENISA incident report, not its
 * provider. Optional: an organization outside the financial sector has no LEI.
 * See F-019.
 */
export function UpdateOrganizationLeiCode({
  organizationLeiCode,
}: {
  organizationLeiCode: string | null;
}) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');

  const updateOrganizationLeiCode = useAction(updateOrganizationLeiCodeAction, {
    onSuccess: () => {
      toast.success(t('organizationLeiCodeUpdated'));
    },
    onError: () => {
      toast.error(t('organizationLeiCodeError'));
    },
  });

  const form = useForm<z.infer<typeof organizationLeiCodeSchema>>({
    resolver: zodResolver(organizationLeiCodeSchema),
    defaultValues: {
      leiCode: organizationLeiCode ?? '',
    },
  });

  const onSubmit = (data: z.infer<typeof organizationLeiCodeSchema>) => {
    updateOrganizationLeiCode.execute(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('organizationLeiCode')}</CardTitle>
            <CardDescription>
              <div className="max-w-[600px]">{t('organizationLeiCodeDescription')}</div>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="leiCode"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      className="md:max-w-[300px] font-mono"
                      autoComplete="off"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck="false"
                      maxLength={20}
                      placeholder="529900T8BM49AURSDO55"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex justify-between">
            <div className="text-muted-foreground text-xs">{t('organizationLeiCodeHint')}</div>
            <Button type="submit" disabled={updateOrganizationLeiCode.status === 'executing'}>
              {updateOrganizationLeiCode.status === 'executing' ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : null}
              {tc('save')}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  );
}
