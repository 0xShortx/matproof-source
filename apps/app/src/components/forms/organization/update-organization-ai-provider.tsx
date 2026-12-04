'use client';

import { updateOrganizationAiProviderAction } from '@/actions/organization/update-organization-ai-provider-action';
import { organizationAiProviderSchema } from '@/actions/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { Badge } from '@matproof/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@matproof/ui/form';
import { Label } from '@matproof/ui/label';
import { RadioGroup, RadioGroupItem } from '@matproof/ui/radio-group';
import { Loader2, Lock } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';

type AiProvider = z.infer<typeof organizationAiProviderSchema>['aiProvider'];

/**
 * Settings → AI provider.
 *
 * Two different things, kept apart on purpose:
 *  - this card: which provider runs the org's AI when Confidential AI Mode is
 *    OFF (`standard` = OpenAI + Anthropic, US; `mistral` = Mistral, Paris).
 *  - Confidential AI Mode: a paid entitlement; when it is on, every AI call
 *    runs in the attested EU enclave and this choice does not apply. The card
 *    then renders read-only and says so, instead of offering a switch that
 *    would do nothing.
 *
 * `mistralAvailable` is the platform key check (MISTRAL_API_KEY): without it
 * the Mistral option is shown disabled rather than letting a customer pick a
 * provider that would then fail closed on the next request.
 */
export function UpdateOrganizationAiProvider({
  aiProvider,
  confidential,
  mistralAvailable,
}: {
  aiProvider: AiProvider;
  confidential: boolean;
  mistralAvailable: boolean;
}) {
  const t = useTranslations('settings');
  const tt = useTranslations('toasts');

  const update = useAction(updateOrganizationAiProviderAction, {
    onSuccess: () => toast.success(tt('aiProviderUpdated')),
    onError: () => toast.error(tt('aiProviderError')),
  });

  const form = useForm<z.infer<typeof organizationAiProviderSchema>>({
    resolver: zodResolver(organizationAiProviderSchema),
    defaultValues: { aiProvider },
  });

  const onSubmit = (data: z.infer<typeof organizationAiProviderSchema>) => update.execute(data);

  const options: Array<{
    value: AiProvider;
    title: string;
    hint: string;
    disabled: boolean;
  }> = [
    {
      value: 'standard',
      title: t('aiProviderStandard'),
      hint: t('aiProviderStandardHint'),
      disabled: confidential,
    },
    {
      value: 'mistral',
      title: t('aiProviderMistral'),
      hint: mistralAvailable ? t('aiProviderMistralHint') : t('aiProviderMistralUnavailable'),
      disabled: confidential || !mistralAvailable,
    },
  ];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t('aiProvider')}</CardTitle>
            <CardDescription>
              <div className="max-w-[600px]">{t('aiProviderDescription')}</div>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {confidential && (
              <div className="flex items-start gap-3 rounded-xs border bg-muted/40 p-3 text-sm">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-medium">{t('aiProviderConfidentialTitle')}</div>
                  <div className="text-muted-foreground">{t('aiProviderConfidentialHint')}</div>
                </div>
              </div>
            )}
            <FormField
              control={form.control}
              name="aiProvider"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        // Auto-submit, same behaviour as the other setting cards.
                        form.handleSubmit(onSubmit)();
                      }}
                      className="grid gap-3"
                      disabled={confidential}
                    >
                      {options.map((o) => (
                        <Label
                          key={o.value}
                          htmlFor={`ai-provider-${o.value}`}
                          className={`flex cursor-pointer items-start gap-3 rounded-xs border p-3 ${
                            o.disabled ? 'cursor-not-allowed opacity-60' : ''
                          }`}
                        >
                          <RadioGroupItem
                            id={`ai-provider-${o.value}`}
                            value={o.value}
                            disabled={o.disabled}
                            className="mt-0.5"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-base">
                              {o.title}
                              {o.value === 'mistral' && (
                                <Badge variant="secondary">{t('aiProviderEuBadge')}</Badge>
                              )}
                            </div>
                            <div className="text-muted-foreground text-sm">{o.hint}</div>
                            {o.value === 'mistral' && (
                              <div className="text-muted-foreground text-xs">
                                {t('aiProviderMistralWeakerNote')}
                              </div>
                            )}
                          </div>
                        </Label>
                      ))}
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex justify-between">
            <div className="text-muted-foreground text-xs">{t('aiProviderSaveHint')}</div>
            {update.status === 'executing' && (
              <div className="flex items-center text-muted-foreground text-sm">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('saving')}
              </div>
            )}
          </CardFooter>
        </Card>
      </form>
    </Form>
  );
}
