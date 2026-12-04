import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

// Attribution/referral cookies — moved from auth/page.tsx (Server Component)
// because Next 16 forbids cookies().set() outside Server Actions / Route
// Handlers / middleware. Any landing-page URL like
// /en/auth?src=contact&p=unknown previously 500'd because the page tried to
// write the mp_auth_attribution cookie directly.
const ATTRIBUTION_QUERY_KEYS = [
  'src',
  'p',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
];

export default function middleware(request: NextRequest) {
  // Redirect the compliance pages that moved OUT of the /security namespace
  // (asset register + BSI Informationsverbund/threat-catalog/Kompendium are
  // Compliance concepts; they now live at top-level routes). Keeps old links,
  // bookmarks, and deep links (/security/assets/<id>) alive. Captures the
  // locale+orgId prefix (group 1) and any sub-path (group 3).
  const movedCompliancePage = request.nextUrl.pathname.match(
    /^(.*)\/security\/(assets|information-domains|threat-catalog|bsi-kompendium)(\/.*)?$/,
  );
  if (movedCompliancePage) {
    const url = request.nextUrl.clone();
    url.pathname = `${movedCompliancePage[1]}/${movedCompliancePage[2]}${movedCompliancePage[3] ?? ''}`;
    return NextResponse.redirect(url, 308);
  }

  // Run next-intl first — it handles locale resolution (e.g. / → /en) and may
  // return a redirect or a rewrite. We then re-issue the response with our own
  // `request.headers` overrides so downstream server components can read
  // `x-pathname` via `headers()`. The pentest cross-product gate in
  // [locale]/(app)/[orgId]/layout.tsx needs this header to distinguish "user
  // is already on the pentest sub-tree" from "user is about to be redirected
  // there" — otherwise the redirect re-fires on its own destination and the
  // browser dies with ERR_TOO_MANY_REDIRECTS.
  const intlResponse = intlMiddleware(request);

  let response: NextResponse;
  if (intlResponse.status >= 300 && intlResponse.status < 400) {
    // Redirect: forward as-is. The redirected request will re-enter this
    // middleware and `x-pathname` will be set for the new pathname.
    response = intlResponse;
  } else {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-pathname', request.nextUrl.pathname);

    const rewriteUrl = intlResponse.headers.get('x-middleware-rewrite');
    response = rewriteUrl
      ? NextResponse.rewrite(new URL(rewriteUrl), {
          request: { headers: requestHeaders },
        })
      : NextResponse.next({
          request: { headers: requestHeaders },
        });

    intlResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    intlResponse.headers.forEach((value, key) => {
      if (key.toLowerCase().startsWith('x-middleware-')) return;
      response.headers.set(key, value);
    });
  }

  const params = request.nextUrl.searchParams;

  // 1. Referral code — persisted for 30 days, survives OAuth round-trip
  const ref = params.get('ref');
  if (ref) {
    response.cookies.set('mp_ref', ref, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });
  }

  // 2. First-touch signup attribution — Better Auth's user.create.after hook
  // reads it once at signup and writes to the User row. 1 day covers the
  // magic-link round-trip.
  const hasAttribution = ATTRIBUTION_QUERY_KEYS.some((k) => params.has(k));
  if (hasAttribution) {
    const payload = {
      src: params.get('src'),
      p: params.get('p'),
      ref: params.get('ref'),
      landing: params.get('redirectTo'),
      utm: {
        source: params.get('utm_source'),
        medium: params.get('utm_medium'),
        campaign: params.get('utm_campaign'),
        content: params.get('utm_content'),
        term: params.get('utm_term'),
      },
    };
    response.cookies.set('mp_auth_attribution', JSON.stringify(payload), {
      httpOnly: false, // Better Auth hook reads via raw cookie header
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24,
      path: '/',
    });
  }

  return response;
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/trpc`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: '/((?!api|trpc|ingest|up|_next|_vercel|.*\\..*).*)',
};
