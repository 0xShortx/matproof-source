'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';

type ConsentState = {
  essential: boolean;
  analytics: boolean;
  marketing: boolean;
};

const CONSENT_KEY = 'cookie-consent';

export function getConsent(): ConsentState {
  if (typeof window === 'undefined') return { essential: true, analytics: false, marketing: false };
  const stored = localStorage.getItem(CONSENT_KEY);
  if (!stored) return { essential: true, analytics: false, marketing: false };
  if (stored === 'all') return { essential: true, analytics: true, marketing: true };
  if (stored === 'essential') return { essential: true, analytics: false, marketing: false };
  try {
    return JSON.parse(stored);
  } catch {
    return { essential: true, analytics: false, marketing: false };
  }
}

export function hasConsent(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(CONSENT_KEY) !== null;
}

export function CookieConsent() {
  const t = useTranslations('cookieConsent');
  const [showBanner, setShowBanner] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [preferences, setPreferences] = useState<ConsentState>({
    essential: true,
    analytics: false,
    marketing: false,
  });

  useEffect(() => {
    if (!hasConsent()) {
      setShowBanner(true);
    }
  }, []);

  const saveConsent = (consent: string | ConsentState) => {
    localStorage.setItem(CONSENT_KEY, typeof consent === 'string' ? consent : JSON.stringify(consent));
    setShowBanner(false);
    setShowPreferences(false);
    // Reload to apply consent changes to tracking scripts
    window.location.reload();
  };

  if (!showBanner) return null;

  if (showPreferences) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background p-6 shadow-lg">
        <div className="mx-auto max-w-3xl">
          <h3 className="text-lg font-semibold">{t('title')}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
          <div className="mt-4 space-y-3">
            <label className="flex items-center gap-3">
              <input type="checkbox" checked disabled className="h-4 w-4" />
              <span className="text-sm font-medium">{t('essential')}</span>
              <span className="text-xs text-muted-foreground">({t('alwaysActive')})</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={preferences.analytics}
                onChange={(e) => setPreferences((p) => ({ ...p, analytics: e.target.checked }))}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium">{t('analytics')}</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={preferences.marketing}
                onChange={(e) => setPreferences((p) => ({ ...p, marketing: e.target.checked }))}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium">{t('marketing')}</span>
            </label>
          </div>
          <div className="mt-4 flex gap-3">
            <button
              onClick={() => saveConsent(preferences)}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {t('savePreferences')}
            </button>
            <button
              onClick={() => saveConsent('all')}
              className="rounded-md bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary/90"
            >
              {t('acceptAll')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background p-4 shadow-lg">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">{t('description')}</p>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => saveConsent('essential')}
            className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-secondary"
          >
            {t('rejectNonEssential')}
          </button>
          <button
            onClick={() => setShowPreferences(true)}
            className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-secondary"
          >
            {t('manage')}
          </button>
          <button
            onClick={() => saveConsent('all')}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t('acceptAll')}
          </button>
        </div>
      </div>
    </div>
  );
}
