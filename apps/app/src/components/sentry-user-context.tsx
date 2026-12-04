'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

interface SentryUserContextProps {
  userId: string;
  email: string;
}

// Mirrors the server-side Sentry.setUser call so client-side errors
// (browser JS throws, React renders, replays) are also attributable
// to the authenticated user. Server-side scope doesn't propagate to
// the browser bundle, so the server values are passed down as props.
export function SentryUserContext({ userId, email }: SentryUserContextProps) {
  useEffect(() => {
    Sentry.setUser({ id: userId, email });
    return () => {
      Sentry.setUser(null);
    };
  }, [userId, email]);

  return null;
}
