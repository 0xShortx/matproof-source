import { auth } from '@/utils/auth';

// JWT HttpOnly cookie name - must match what HybridAuthGuard reads
const JWT_COOKIE_NAME = 'matproof-jwt';

const ALLOWED_ORIGINS = new Set([
  'https://app.matproof.com',
  'https://portal.matproof.com',
  'https://editor.matproof.com',
  'http://localhost:3000',
  'http://localhost:3002',
  'http://localhost:3004',
]);

function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? '';
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };
}

// Generic "verification email sent" response used to shadow signup-existence
// errors so attackers can't enumerate accounts via the sign-up endpoint.
const GENERIC_SIGNUP_OK = {
  message: 'If this email is valid, a verification link has been sent.',
};

/**
 * Wraps the better-auth handler to:
 *  1. Move the `set-auth-jwt` header into an HttpOnly cookie (XSS defense).
 *  2. Normalize sign-up responses so "user already exists" is indistinguishable
 *     from "new user created" — closes API-AUTH-02 enumeration.
 */
async function wrappedHandler(request: Request): Promise<Response> {
  const response = await auth.handler(request);
  const corsHeaders = getCorsHeaders(request);

  // ─── Signup enumeration defense ──
  // Better Auth returns distinct 422 bodies for existing emails. Collapse
  // them to the same 200 shape as a successful pre-verification signup.
  let bodyOverride: string | null = null;
  let statusOverride: number | null = null;
  const urlPath = new URL(request.url).pathname;
  if (urlPath.endsWith('/sign-up/email') && request.method === 'POST') {
    if (response.status === 422) {
      try {
        const bodyText = await response.clone().text();
        const parsed = JSON.parse(bodyText) as { code?: string };
        if (parsed.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') {
          bodyOverride = JSON.stringify(GENERIC_SIGNUP_OK);
          statusOverride = 200;
        }
      } catch {
        // Non-JSON body — leave as-is
      }
    }
  }

  const jwtToken = response.headers.get('set-auth-jwt');
  const newResponse = new Response(bodyOverride ?? response.body, {
    status: statusOverride ?? response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  });

  // Strip tech-stack disclosure (API-INFO-01 / WEB-MISCONF-02)
  newResponse.headers.delete('x-powered-by');

  // Add CORS headers
  for (const [key, value] of Object.entries(corsHeaders)) {
    newResponse.headers.set(key, value);
  }

  if (jwtToken) {
    const isSecure = request.url.startsWith('https');
    const maxAge = 15 * 60; // 15 minutes - matches JWT expiry
    // Domain=.matproof.com so cookie is sent to api.matproof.com too
    const domainPart = isSecure ? 'Domain=.matproof.com; ' : '';

    newResponse.headers.append(
      'Set-Cookie',
      `${JWT_COOKIE_NAME}=${jwtToken}; HttpOnly; ${isSecure ? 'Secure; ' : ''}${domainPart}SameSite=Lax; Path=/; Max-Age=${maxAge}`,
    );
  }

  return newResponse;
}

async function handleOptions(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request),
  });
}

export { wrappedHandler as GET, wrappedHandler as POST, handleOptions as OPTIONS };
