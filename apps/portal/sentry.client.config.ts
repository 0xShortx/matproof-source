import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,

  // Lets us slice errors by which Matproof service produced them inside
  // the shared Sentry project. Set as a tag (not the project itself)
  // because we want one place to triage across app/portal/editor.
  initialScope: {
    tags: { service: 'portal' },
  },

  // Capture 10% of transactions for performance monitoring in production
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Tag every event with the deploy SHA so errors group by release.
  release: process.env.NEXT_PUBLIC_GIT_SHA ?? process.env.GIT_SHA ?? process.env.GITHUB_SHA,

  replaysOnErrorSampleRate: 1.0,
  replaysSessionSampleRate: 0.0,

  integrations: [
    Sentry.replayIntegration({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],

  enabled: process.env.NODE_ENV === 'production',
});
