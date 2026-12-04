import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './src/i18n/routing';

const handleI18n = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  // The public trust-portal pages have no Server Actions (the access-request
  // forms are client components that fetch the API directly). Bots POST
  // malformed multipart bodies to them, which Next's App Router tries to parse
  // as a Server Action FormData payload and throws an unhandled
  // "TypeError: Failed to parse body as FormData". Reject non-GET/HEAD here,
  // before that parse happens, so it never reaches the page handler. Scoped to
  // the trust portal so the (app) Server Actions (login, accept-policies, …)
  // that legitimately POST to page routes are untouched.
  //
  // The host check is not redundant: on the custom domain, next.config.ts
  // rewrites trust.matproof.com/:slug -> /en/trust-portal/:slug in
  // `beforeFiles`, and middleware runs BEFORE beforeFiles rewrites. So here the
  // pathname is still /:slug and the path check alone misses every
  // custom-domain request — which is exactly how the original guard leaked.
  const host = request.headers.get('host') ?? '';
  const isTrustPortal =
    request.nextUrl.pathname.includes('/trust-portal') || host.startsWith('trust.');

  if (request.method !== 'GET' && request.method !== 'HEAD' && isTrustPortal) {
    return new NextResponse('Method Not Allowed', { status: 405 });
  }
  return handleI18n(request);
}

export const config = {
  matcher: '/((?!api|trpc|up|_next|_vercel|ingest|.*\\..*).*)',
};

// 2026-06-13: deployed standalone to ship the trust-portal 405 guard above —
// the selective-deploy filter needs an apps/portal/** change to trigger a Portal build.
// 2026-07-21: the guard missed trust.matproof.com entirely (see host check
// above); Sentry kept logging the FormData TypeError from 2026-06-13 onwards.
