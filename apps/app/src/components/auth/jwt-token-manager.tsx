'use client';

/**
 * JwtTokenManager is now a no-op.
 * JWT tokens are managed via HttpOnly cookies by better-auth's nextCookies() plugin.
 * Bearer token for API calls is sent automatically via session cookie.
 */
export function JwtTokenManager() {
  return null;
}
