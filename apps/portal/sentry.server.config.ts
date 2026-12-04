import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,

  initialScope: {
    tags: { service: 'portal' },
  },

  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  release: process.env.GIT_SHA ?? process.env.GITHUB_SHA,
  enabled: process.env.NODE_ENV === 'production',
});
