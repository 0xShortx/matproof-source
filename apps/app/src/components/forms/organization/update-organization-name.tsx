'use client';

import { updateOrganizationNameAction } from '@/actions/organization/update-organization-name-action';
import { organizationNameSchema } from '@/actions/schema';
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

export function UpdateOrganizationName({ organizationName }: { organizationName: string }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const tt = useTranslations('toasts');

  const updateOrganizationName = useAction(updateOrganizationNameAction, {
    onSuccess: () => {
      toast.success(tt('organizationNameUpdated'));
    },
    onError: () => {
      toast.error(tt('organizationNameError'));
    },
  });

  const form = useForm<z.infer<typeof organizationNameSchema>>({
    resolver: zodResolver(organizationNameSchema),
    defaultValues: {
      name: organizationName,
    },
  });

  const onSubmit = (data: z.infer<typeof organizationNameSchema>) => {
    updateOrganizationName.execute(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('organizationName')}</CardTitle>

            <CardDescription>
              <div className="max-w-[600px]">
                {t('organizationNameDescription')}
              </div>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="name"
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
                      maxLength={32}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex justify-between">
            <div className="text-muted-foreground text-xs">
              {t('organizationNameHint')}
            </div>
            <Button type="submit" disabled={updateOrganizationName.status === 'executing'}>
              {updateOrganizationName.status === 'executing' ? (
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
