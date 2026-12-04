'use client';

import posthog from 'posthog-js';
import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { stripEmailFromPostHogEvent } from '@/lib/strip-email-param';
import { useEffect } from 'react';

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
const isValidConfig = typeof window !== 'undefined' && posthogKey && posthogHost && !posthogHost.startsWith('env:');

if (isValidConfig) {
  posthog.init(posthogKey, {
    api_host: posthogHost,
    person_profiles: 'identified_only',
    capture_pageview: true,
    capture_pageleave: true,
    // Signup links carry ?email= for the /auth prefill: never send it.
    before_send: (event) => stripEmailFromPostHogEvent(event),
  });
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  if (!isValidConfig) {
    return <>{children}</>;
  }

  return <PHProvider client={posthog as any}>{children}</PHProvider>;
}

// Call this after login to identify the user in PostHog
export function identifyPostHogUser(userId: string, email: string, name?: string) {
  if (typeof window !== 'undefined') {
    posthog.identify(userId, { email, name });
  }
}

// Call this on logout
export function resetPostHog() {
  if (typeof window !== 'undefined') {
    posthog.reset();
  }
}
