'use client';

import { createContextEntryAction } from '@/actions/context-hub/create-context-entry-action';
import { updateContextEntryAction } from '@/actions/context-hub/update-context-entry-action';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@matproof/ui/accordion';
import { Button } from '@matproof/ui/button';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Textarea } from '@matproof/ui/textarea';
import type { Context } from '@db';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

export function ContextForm({ entry, onSuccess }: { entry?: Context; onSuccess?: () => void }) {
  const t = useTranslations('settings.contextHub');
  const [isPending, startTransition] = useTransition();

  async function onSubmit(formData: FormData) {
    startTransition(async () => {
      try {
        if (entry) {
          const result = await updateContextEntryAction({
            id: entry.id,
            question: formData.get('question') as string,
            answer: formData.get('answer') as string,
          });
          if (result?.data) {
            toast.success('Context entry updated');
            onSuccess?.();
          }
        } else {
          const result = await createContextEntryAction({
            question: formData.get('question') as string,
            answer: formData.get('answer') as string,
          });
          if (result?.data) {
            toast.success('Context entry created');
            onSuccess?.();
          }
        }
      } catch (error) {
        toast.error('Something went wrong');
      }
    });
  }

  return (
    <div className="scrollbar-hide h-[calc(100vh-250px)] overflow-auto">
      <Accordion type="multiple" defaultValue={['context']}>
        <AccordionItem value="context">
          <AccordionTrigger>{t('contextEntry')}</AccordionTrigger>
          <AccordionContent>
            <form action={onSubmit} className="flex flex-col gap-4 space-y-4">
              <input type="hidden" name="id" value={entry?.id} />
              <div className="space-y-2">
                <Label htmlFor="question">{t('question')}</Label>
                <div className="mt-3">
                  <Input
                    id="question"
                    name="question"
                    placeholder={t('questionPlaceholder')}
                    defaultValue={entry?.question}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="answer">{t('answer')}</Label>
                <div className="mt-3">
                  <Textarea
                    id="answer"
                    name="answer"
                    placeholder={t('answerPlaceholder')}
                    defaultValue={entry?.answer}
                    required
                  />
                </div>
              </div>
              <Button type="submit" disabled={isPending} className="justify-self-end">
                {entry ? t('update') : t('create')}{' '}
                {isPending && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              </Button>
            </form>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
