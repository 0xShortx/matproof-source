import { createHmac, timingSafeEqual } from 'node:crypto';

const UNSUBSCRIBE_SECRET =
  process.env.UNSUBSCRIBE_SECRET || process.env.AUTH_SECRET || 'fallback-secret';

function getAppBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_BETTER_AUTH_URL) {
    return process.env.NEXT_PUBLIC_BETTER_AUTH_URL;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }
  return 'https://app.matproof.com';
}

function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  return 'https://api.matproof.com';
}

/**
 * Generate a secure unsubscribe token for an email address.
 */
export function generateUnsubscribeToken(email: string): string {
  const hmac = createHmac('sha256', UNSUBSCRIBE_SECRET);
  hmac.update(email);
  return hmac.digest('base64url');
}

/**
 * Verify an unsubscribe token matches an email address (timing-safe).
 */
export function verifyUnsubscribeToken(email: string, token: string): boolean {
  const expected = generateUnsubscribeToken(email);
  const expectedBuf = Buffer.from(expected);
  const tokenBuf = Buffer.from(token);
  if (expectedBuf.length !== tokenBuf.length) return false;
  return timingSafeEqual(expectedBuf, tokenBuf);
}

/**
 * Unsubscribe URL pointing at the user-facing preferences page (GET).
 */
export function getUnsubscribeUrl(email: string): string {
  const token = generateUnsubscribeToken(email);
  const baseUrl = getAppBaseUrl();
  return `${baseUrl}/unsubscribe/preferences?email=${encodeURIComponent(email)}&token=${token}`;
}

/**
 * Unsubscribe URL for RFC 8058 one-click List-Unsubscribe headers.
 * Points at the API POST endpoint that Gmail/Yahoo/etc. invoke directly.
 */
export function getOneClickUnsubscribeUrl(email: string): string {
  const token = generateUnsubscribeToken(email);
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}/v1/email/unsubscribe?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
}
