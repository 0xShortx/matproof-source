'use client';

import { updateOrganizationWebsiteAction } from '@/actions/organization/update-organization-website-action';
import { organizationWebsiteSchema } from '@/actions/schema';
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

export function UpdateOrganizationWebsite({
  organizationWebsite,
}: {
  organizationWebsite: string;
}) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const updateOrganizationWebsite = useAction(updateOrganizationWebsiteAction, {
    onSuccess: () => {
      toast.success(tt('organizationWebsiteUpdated'));
    },
    onError: () => {
      toast.error(tt('organizationWebsiteError'));
    },
  });

  const form = useForm<z.infer<typeof organizationWebsiteSchema>>({
    resolver: zodResolver(organizationWebsiteSchema),
    defaultValues: {
      website: organizationWebsite,
    },
  });

  const onSubmit = (data: z.infer<typeof organizationWebsiteSchema>) => {
    updateOrganizationWebsite.execute(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('organizationWebsite')}</CardTitle>

            <CardDescription>
              <div className="max-w-[600px]">
                {t('organizationWebsiteDescription')}
              </div>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      className="md:max-w-[300px]"
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck="false"
                      maxLength={255}
                      placeholder="https://example.com"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex justify-between">
            <div className="text-muted-foreground text-xs">
              {t('organizationWebsiteHint')}
            </div>
            <Button type="submit" disabled={updateOrganizationWebsite.status === 'executing'}>
              {updateOrganizationWebsite.status === 'executing' ? (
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
