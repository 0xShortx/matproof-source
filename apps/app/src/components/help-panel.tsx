'use client';

import { askHumanAction } from '@/actions/help/ask-human';
import { useAppShell } from '@matproof/ui';
import { Button } from '@matproof/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@matproof/ui/popover';
import { Textarea } from '@matproof/ui/textarea';
import { HelpCircle, MessageSquare, Send, User } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/**
 * Help without calls (self-serve plan, Phase 4.3).
 * 1. First answer: the AI assistant. It already gets the org's setup state
 *    (provider, integrations, checklist) as extra system context.
 * 2. Second: "Ask a human", a written question to support@matproof.com.
 *    Promise shown to the user: answer in 1 business day.
 *
 * Mounted in the app navbar (AppShellWrapper), next to the assistant trigger.
 */
export function HelpPanel({ organizationId }: { organizationId: string }) {
  const t = useTranslations('helpPanel');
  const { setAIChatOpen } = useAppShell();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<'idle' | 'sent' | 'error' | 'rate_limited' | 'too_short'>('idle');

  const { execute, isExecuting } = useAction(askHumanAction, {
    onSuccess: ({ data }) => {
      if (data?.success) {
        setState('sent');
        setQuestion('');
      } else {
        setState(data?.error === 'rate_limited' ? 'rate_limited' : 'error');
      }
    },
    onError: () => setState('error'),
  });

  const submit = () => {
    if (question.trim().length < 10) {
      setState('too_short');
      return;
    }
    execute({ organizationId, question: question.trim(), pageUrl: window.location.href });
  };

  const message =
    state === 'sent'
      ? t('sent')
      : state === 'error'
        ? t('error')
        : state === 'rate_limited'
          ? t('rateLimited')
          : state === 'too_short'
            ? t('tooShort')
            : null;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && state !== 'sent') setState('idle');
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('button')}
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          data-testid="help-panel-trigger"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-4">
        <div>
          <p className="text-sm font-medium">{t('title')}</p>
          <p className="text-xs text-muted-foreground">{t('description')}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setAIChatOpen(true);
          }}
          className="flex w-full items-start gap-3 rounded-md border p-3 text-left transition-colors hover:bg-muted"
        >
          <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            <span className="block text-sm font-medium">{t('askAssistant')}</span>
            <span className="block text-xs text-muted-foreground">{t('askAssistantHint')}</span>
          </span>
        </button>

        <div className="space-y-2 rounded-md border p-3">
          <div className="flex items-start gap-3">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <span className="block text-sm font-medium">{t('askHuman')}</span>
              <span className="block text-xs text-muted-foreground">{t('askHumanHint')}</span>
            </span>
          </div>
          {state === 'sent' ? (
            <p className="text-sm" role="status">
              {message}
            </p>
          ) : (
            <>
              <Textarea
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (state !== 'idle') setState('idle');
                }}
                placeholder={t('placeholder')}
                rows={4}
                maxLength={5000}
                aria-label={t('askHuman')}
              />
              {message && (
                <p className="text-xs text-destructive" role="alert">
                  {message}
                </p>
              )}
              <Button size="sm" className="w-full" onClick={submit} disabled={isExecuting}>
                <Send className="mr-2 h-3.5 w-3.5" />
                {isExecuting ? t('sending') : t('send')}
              </Button>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
