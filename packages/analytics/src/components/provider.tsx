'use client';

import posthog from 'posthog-js';
import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { useEffect } from 'react';
import { PostHogPageView } from './page-view';

interface ProviderProps {
  children: React.ReactNode;
  userId?: string | undefined;
  userEmail?: string | undefined;
  enabled?: boolean;
}

export function AnalyticsProvider({ children, userId, userEmail, enabled = true }: ProviderProps) {
  useEffect(() => {
    if (!enabled) return;
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || !process.env.NEXT_PUBLIC_POSTHOG_HOST) {
      return;
    }

    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      capture_pageview: true,
      session_recording: {
        maskAllInputs: false,
        maskInputOptions: {
          password: true,
        },
      },
      loaded: (ph) => {
        if (userId) {
          ph.identify(userId, {
            email: userEmail,
          });
        }
      },
    });
  }, [enabled]);

  return (
    <PHProvider client={posthog}>
      <PostHogPageView />
      {children}
    </PHProvider>
  );
}
