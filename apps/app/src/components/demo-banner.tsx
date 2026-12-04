'use client';

import { authClient } from '@/utils/auth-client';
import { trackEvent } from '@/utils/tracking';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { useCallback, useEffect, useState } from 'react';

const DEMO_BLOCKED_EVENT = 'matproof:demo-blocked';
/** The demo template's primary framework (ISO 27001). */
const DEMO_DEFAULT_FRAMEWORK_ID = 'frk_681ecc34e85064efdbb76993';
const DEFAULT_BLOCKED_MESSAGE =
  'This is not available in the demo. Connect your real systems in your own trial.';

/** Open the "not in the demo" dialog from anywhere (UpgradeGate, API errors). */
export function openDemoBlockedDialog(reason?: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DEMO_BLOCKED_EVENT, { detail: reason }));
}

/** Signup URL for the normal trial, with the demo's framework preselected. */
export function buildDemoSignupUrl(locale: string, frameworkId?: string | null): string {
  const params = new URLSearchParams({ product: 'compliance', from: 'demo', src: 'demo_sandbox' });
  if (frameworkId) params.set('framework', frameworkId);
  return `/${locale}/auth?${params.toString()}`;
}

interface DemoBannerProps {
  organizationId: string;
  locale: string;
  demoExpiresAt: Date | string | null;
  frameworkId?: string | null;
}

/**
 * Sticky banner for personal demo sandboxes. The CTA signs the synthetic demo
 * session out first: the auth page redirects signed-in users to their
 * dashboard, and the real signup must happen under the visitor's own address.
 */
export function DemoBanner({
  organizationId,
  locale,
  demoExpiresAt,
  frameworkId = DEMO_DEFAULT_FRAMEWORK_ID,
}: DemoBannerProps) {
  const [dialogReason, setDialogReason] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const onBlocked = (e: Event) => {
      const detail = (e as CustomEvent<string | undefined>).detail;
      setDialogReason(detail || DEFAULT_BLOCKED_MESSAGE);
    };
    window.addEventListener(DEMO_BLOCKED_EVENT, onBlocked);
    return () => window.removeEventListener(DEMO_BLOCKED_EVENT, onBlocked);
  }, []);

  const startTrial = useCallback(
    async (placement: 'banner' | 'dialog') => {
      setLeaving(true);
      trackEvent('demo_to_trial', { organizationId, placement, framework: frameworkId ?? undefined });
      try {
        await authClient.signOut();
      } catch {
        // Fall through: the auth page still works, it just may redirect once.
      }
      window.location.href = buildDemoSignupUrl(locale, frameworkId);
    },
    [organizationId, locale, frameworkId],
  );

  const daysLeft = demoExpiresAt
    ? Math.max(0, Math.ceil((new Date(demoExpiresAt).getTime() - Date.now()) / 86_400_000))
    : null;

  return (
    <>
      <div className="sticky top-0 z-50 flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-primary/20 bg-primary px-4 py-2 text-sm text-primary-foreground">
        <span>
          This is a sample company.
          {daysLeft !== null && (
            <span className="opacity-80">
              {' '}
              Your demo workspace is deleted in {daysLeft} {daysLeft === 1 ? 'day' : 'days'}.
            </span>
          )}
        </span>
        <button
          type="button"
          disabled={leaving}
          onClick={() => startTrial('banner')}
          className="font-semibold underline underline-offset-4 hover:opacity-90 disabled:opacity-60"
        >
          Set this up for your company →
        </button>
      </div>

      <Dialog open={dialogReason !== null} onOpenChange={(open) => !open && setDialogReason(null)}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Not available in the demo</DialogTitle>
            <DialogDescription className="pt-2">{dialogReason}</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Connect your real systems, invite your team and export reports in your own 14-day
            trial.
          </p>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setDialogReason(null)}>
              Keep exploring
            </Button>
            <Button
              disabled={leaving}
              onClick={() => startTrial('dialog')}
              className="h-auto whitespace-normal"
            >
              Start your 14-day trial →
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
