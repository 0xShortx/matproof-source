'use server';

import { track } from '@/app/posthog';
import { auth } from '@/utils/auth';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

export interface DemoFormState {
  error?: string;
  email?: string;
}

const LOCALES = ['en', 'de', 'fr', 'es', 'nl', 'it'] as const;
const MIN_FILL_MS = 1500;

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  locale: z.enum(LOCALES).catch('en'),
  // Honeypot: hidden from humans, bots fill it.
  company_website: z.string().max(0).optional().or(z.literal('')),
  // Render timestamp: a submit faster than a human can type is a bot.
  rendered_at: z.coerce.number().optional(),
});

function apiBaseUrl(): string {
  return process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
}

async function signCookieValue(value: string, secret: string): Promise<string> {
  // Same format as better-call's signCookieValue (value.base64(HMAC-SHA256)).
  // Next's cookies().set() URL-encodes it once, as better-call does.
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return `${value}.${btoa(String.fromCharCode(...new Uint8Array(sig)))}`;
}

/**
 * Public /demo form handler. Creates (or reuses) a personal sandbox via the
 * API (authenticated by INTERNAL_API_TOKEN), then signs the returned Better
 * Auth session token into the normal session cookie and redirects into the
 * sandbox. The session belongs to a synthetic demo user, never to a real
 * account with the typed email (see DemoSandboxService).
 */
export async function startDemoSandbox(_prev: DemoFormState, formData: FormData): Promise<DemoFormState> {
  const parsed = schema.safeParse({
    email: formData.get('email'),
    locale: formData.get('locale'),
    company_website: formData.get('company_website') ?? '',
    rendered_at: formData.get('rendered_at') ?? undefined,
  });
  const rawEmail = String(formData.get('email') ?? '');
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === 'email')) {
      return { error: 'Enter a valid work email.', email: rawEmail };
    }
    return { error: 'Something went wrong. Please try again.', email: rawEmail };
  }
  const { email, locale, rendered_at } = parsed.data;
  if (rendered_at && Date.now() - rendered_at < MIN_FILL_MS) {
    return { error: 'Something went wrong. Please try again.', email };
  }

  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  const userAgent = h.get('user-agent') ?? undefined;

  let currentUserId: string | undefined;
  try {
    const session = await auth.api.getSession({ headers: h });
    currentUserId = session?.user?.id;
  } catch {
    currentUserId = undefined;
  }

  let result: {
    organizationId: string;
    sessionToken: string;
    sessionExpiresAt: string;
    reused: boolean;
    frameworkId: string;
  };
  try {
    const token = process.env.INTERNAL_API_TOKEN;
    const res = await fetch(`${apiBaseUrl()}/v1/demo-sandbox`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Internal-Token': token } : {}),
      },
      body: JSON.stringify({ email, ip, userAgent: userAgent?.slice(0, 500), currentUserId, locale }),
      signal: AbortSignal.timeout(45_000),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const message =
        res.status === 429
          ? 'Too many demo workspaces requested from here. Try again in an hour.'
          : typeof data?.message === 'string'
            ? data.message
            : 'Could not create your demo workspace. Please try again.';
      return { error: message, email };
    }
    result = data;
  } catch (err) {
    console.error('[demo] sandbox request failed', err instanceof Error ? err.message : err);
    return { error: 'Could not create your demo workspace. Please try again.', email };
  }

  const ctx = await auth.$context;
  const cookie = ctx.authCookies.sessionToken;
  const value = await signCookieValue(result.sessionToken, ctx.secret);
  const attrs = cookie.attributes;
  (await cookies()).set(cookie.name, value, {
    httpOnly: attrs.httpOnly ?? true,
    secure: attrs.secure,
    path: attrs.path ?? '/',
    domain: attrs.domain,
    sameSite: (attrs.sameSite?.toLowerCase() as 'lax' | 'strict' | 'none' | undefined) ?? 'lax',
    expires: new Date(result.sessionExpiresAt),
  });

  if (!result.reused) {
    void track(result.organizationId, 'demo_started', {
      organizationId: result.organizationId,
      locale,
      emailDomain: email.split('@')[1],
    });
  }

  redirect(`/${locale}/${result.organizationId}`);
}
