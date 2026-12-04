export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // @sentry/nextjs v8+ no longer auto-loads sentry.server.config.ts;
    // server + edge init has to happen here or errors silently drop.
    await import('../sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('../sentry.edge.config');
  }
}

// Next.js's instrumentation API looks for an `onRequestError` export to
// auto-report App Router request errors. @sentry/nextjs v10 ships this
// as `captureRequestError`; re-export under the name Next.js expects.
export { captureRequestError as onRequestError } from '@sentry/nextjs';
