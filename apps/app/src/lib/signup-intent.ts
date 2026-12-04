/**
 * Carries the framework a visitor picked on matproof.com (`?framework=dora`)
 * across login (magic link or OAuth) into /setup, where it is preselected.
 * A short-lived first-party cookie, because the login round-trip drops the
 * query string.
 */

const COOKIE = 'mp_signup_framework';
const SLUG = /^[a-z0-9-]{2,40}$/;

export function isFrameworkSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG.test(value);
}

export function rememberSignupFramework(slug: string): void {
  if (!isFrameworkSlug(slug)) return;
  document.cookie = `${COOKIE}=${slug}; path=/; max-age=86400; samesite=lax`;
}

export function readSignupFramework(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
  const value = match?.[1] ?? null;
  return isFrameworkSlug(value) ? value : null;
}

export function clearSignupFramework(): void {
  document.cookie = `${COOKIE}=; path=/; max-age=0`;
}

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Match a landing slug ("iso-27001", "eu-ai-act") to a framework by name. */
export function matchFrameworkSlug<T extends { id: string; name: string }>(
  slug: string,
  frameworks: T[],
): T | undefined {
  const wanted = normalize(slug);
  if (!wanted) return undefined;
  return (
    frameworks.find((f) => normalize(f.name) === wanted) ??
    frameworks.find((f) => normalize(f.name).startsWith(wanted))
  );
}
