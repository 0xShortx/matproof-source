'use client';

import { publishAllPoliciesAction } from '@/actions/policies/publish-all';
import { Link, useRouter } from '@/i18n/navigation';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Loader2, Rocket } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { PublishGate } from '../lib/publish-gate';

/** How often the page re-checks the gate while the core policies are tailored. */
const GENERATING_POLL_MS = 8_000;
/** Stop polling after this; the onboarding job tailors core policies in about a minute. */
const GENERATING_POLL_MAX_MS = 15 * 60 * 1000;

/**
 * Primary action on the questionnaire empty state: publish the generated
 * policies in one click (the existing publish-all action), then refresh so the
 * questionnaire tools appear. Answers come only from published policies.
 *
 * While the onboarding job still tailors the core policies (gate
 * 'generating'), the card refreshes the server components every few seconds,
 * so the button enables by itself when Onboarding.policies flips.
 */
export function PublishCorePoliciesCard({
  organizationId,
  gate,
}: {
  organizationId: string;
  gate: PublishGate;
}) {
  const t = useTranslations('questionnaire');
  const router = useRouter();

  // True once polling gave up: then ask for a manual refresh.
  const [pollExpired, setPollExpired] = useState(false);

  useEffect(() => {
    if (gate !== 'generating') return;
    setPollExpired(false);
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      if (Date.now() - startedAt > GENERATING_POLL_MAX_MS) {
        window.clearInterval(id);
        setPollExpired(true);
        return;
      }
      if (document.visibilityState === 'visible') router.refresh();
    }, GENERATING_POLL_MS);
    return () => window.clearInterval(id);
  }, [gate, router]);

  const { execute, isExecuting } = useAction(publishAllPoliciesAction, {
    onSuccess: ({ data }) => {
      if (data?.success) {
        toast.success(t('publishSuccess'));
        router.refresh();
      } else {
        toast.error(
          data?.error === 'Only organization owners can publish all policies'
            ? t('publishOwnerOnly')
            : t('publishFailed'),
        );
      }
    },
    onError: () => {
      toast.error(t('publishFailed'));
    },
  });

  const isReady = gate === 'ready' || gate === 'readyCore';
  const message =
    gate === 'notOwner'
      ? t('publishOwnerOnly')
      : gate === 'generating' && pollExpired
        ? t('publishRefreshManually')
        : gate === 'generating' || gate === 'noDrafts'
          ? t('publishWaitForOnboarding')
          : gate === 'readyCore'
            ? t('publishCoreHint')
            : t('publishAndContinueHint');

  return (
    <Card
      className="mb-4 border-primary/30 bg-primary/5"
      data-testid="questionnaire-publish-core-policies"
    >
      <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-sm text-muted-foreground">{message}</p>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button variant="outline" asChild>
            <Link href={`/${organizationId}/policies`}>{t('reviewPoliciesFirst')}</Link>
          </Button>
          <Button
            onClick={() =>
              execute({ organizationId, scope: gate === 'readyCore' ? 'core' : 'all' })
            }
            disabled={!isReady || isExecuting}
          >
            {isExecuting || (gate === 'generating' && !pollExpired) ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Rocket className="mr-2 h-4 w-4" />
            )}
            {t('publishAndContinue')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
