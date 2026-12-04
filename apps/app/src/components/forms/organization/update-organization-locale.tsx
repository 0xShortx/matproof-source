'use client';

import { updateOrganizationLocaleAction } from '@/actions/organization/update-organization-locale-action';
import { organizationLocaleSchema } from '@/actions/schema';
import { languageNames } from '@/i18n/routing';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

const localeOptions = ['en', 'de', 'fr', 'es', 'nl', 'it'] as const;

export function UpdateOrganizationLocale({ currentLocale }: { currentLocale: string }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const updateLocale = useAction(updateOrganizationLocaleAction, {
    onSuccess: () => {
      toast.success(tt('aiContentLanguageUpdated'));
    },
    onError: () => {
      toast.error(tt('aiContentLanguageError'));
    },
  });

  const form = useForm<z.infer<typeof organizationLocaleSchema>>({
    resolver: zodResolver(organizationLocaleSchema),
    defaultValues: {
      locale: currentLocale as z.infer<typeof organizationLocaleSchema>['locale'],
    },
  });

  const onSubmit = (data: z.infer<typeof organizationLocaleSchema>) => {
    updateLocale.execute(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('aiContentLanguage')}</CardTitle>
            <CardDescription>
              <div className="max-w-[600px]">
                {t('aiContentLanguageDescription')}
              </div>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="locale"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="md:max-w-[300px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {localeOptions.map((loc) => (
                          <SelectItem key={loc} value={loc}>
                            {languageNames[loc]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex justify-between">
            <div className="text-muted-foreground text-xs">
              {t('aiContentLanguageHint')}
            </div>
            <Button type="submit" disabled={updateLocale.status === 'executing'}>
              {updateLocale.status === 'executing' ? (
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
