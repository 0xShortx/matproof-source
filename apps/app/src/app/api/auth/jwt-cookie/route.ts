import { auth } from '@/utils/auth';
import { headers } from 'next/headers';

// JWT HttpOnly cookie name - must match what HybridAuthGuard reads
const JWT_COOKIE_NAME = 'matproof-jwt';

/**
 * POST /api/auth/jwt-cookie
 *
 * Refreshes the JWT HttpOnly cookie. Called by the client-side JWT manager
 * to ensure the cookie stays fresh (before the 15m JWT expiry).
 *
 * This endpoint:
 * 1. Validates the user's session via better-auth session cookie
 * 2. Generates a fresh JWT
 * 3. Sets it as an HttpOnly cookie
 *
 * Returns 200 with { ok: true } on success, 401 if not authenticated.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    let jwtToken: string | undefined;
    try {
      const result = await auth.api.getToken({ headers: await headers() });
      jwtToken = result?.token;
    } catch {
      return Response.json({ error: 'Not authenticated' }, { status: 401 });
    }

    if (!jwtToken) {
      return Response.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const isSecure = request.url.startsWith('https');
    const maxAge = 15 * 60; // 15 minutes - matches JWT expiry
    // Domain=.matproof.com so cookie is sent to api.matproof.com too
    const domainPart = isSecure ? 'Domain=.matproof.com; ' : '';

    const response = Response.json({ ok: true });
    response.headers.append(
      'Set-Cookie',
      `${JWT_COOKIE_NAME}=${jwtToken}; HttpOnly; ${isSecure ? 'Secure; ' : ''}${domainPart}SameSite=Strict; Path=/; Max-Age=${maxAge}`,
    );

    return response;
  } catch (error) {
    console.error('[jwt-cookie] Error refreshing JWT cookie:', error);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
