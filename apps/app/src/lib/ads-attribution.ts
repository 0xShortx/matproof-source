import { db } from '@db/server';
import { cookies } from 'next/headers';

/**
 * Google Ads attribution plumbing (ads-engine 2026-06).
 *
 * The landing site persists first-touch attribution (gclid/UTM/landing path)
 * in the `mp_tracking` cookie scoped to `.matproof.com`, so it is readable
 * here at signup. We store the whitelisted payload on Organization.attribution
 * and log funnel events to AdsConversion for the offline-conversion uploader.
 */

const TRACKING_COOKIE = 'mp_tracking';

const STRING_FIELDS = [
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'msclkid',
  'utmSource',
  'utmMedium',
  'utmCampaign',
  'utmContent',
  'utmTerm',
  'referrer',
  'landingPath',
  'capturedAt',
  'signupSource',
  'signupProduct',
] as const;

export type AdsAttribution = Partial<Record<(typeof STRING_FIELDS)[number], string>>;

export async function readTrackingCookie(): Promise<AdsAttribution | null> {
  try {
    const jar = await cookies();
    const raw = jar.get(TRACKING_COOKIE)?.value;
    if (!raw) return null;

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // The landing site writes the cookie URI-encoded; depending on the
      // runtime the value may arrive still encoded.
      parsed = JSON.parse(decodeURIComponent(raw));
    }
    if (!parsed || typeof parsed !== 'object') return null;

    const out: AdsAttribution = {};
    for (const key of STRING_FIELDS) {
      const value = (parsed as Record<string, unknown>)[key];
      if (typeof value === 'string' && value.length > 0 && value.length < 512) {
        out[key] = value;
      }
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    // Attribution must never break signup.
    return null;
  }
}

export type AdsConversionEvent =
  | 'trial_start'
  | 'pentest_sub_start'
  | 'compliance_sub_start'
  | 'pentest_overage';

/**
 * Logs a conversion event when the attribution carries a Google click ID.
 * Idempotent via the (eventName, sourceId) unique constraint; never throws —
 * the calling paths (signup, Stripe webhooks) must not fail on logging.
 */
export async function recordAdsConversion(opts: {
  organizationId: string;
  eventName: AdsConversionEvent;
  sourceId: string;
  valueCents: number;
  currency?: string;
  attribution: Pick<AdsAttribution, 'gclid' | 'gbraid' | 'wbraid'> | null | undefined;
}): Promise<void> {
  const { attribution } = opts;
  if (!attribution?.gclid && !attribution?.gbraid && !attribution?.wbraid) return;

  try {
    await db.adsConversion.create({
      data: {
        organizationId: opts.organizationId,
        eventName: opts.eventName,
        sourceId: opts.sourceId,
        valueCents: opts.valueCents,
        currency: opts.currency ?? 'EUR',
        gclid: attribution.gclid,
        gbraid: attribution.gbraid,
        wbraid: attribution.wbraid,
      },
    });
  } catch (error) {
    // P2002 (duplicate event) is expected on webhook retries; anything else
    // is logged but still swallowed.
    const code = (error as { code?: string })?.code;
    if (code !== 'P2002') {
      console.error('[ads-attribution] failed to record conversion:', error);
    }
  }
}

/** Click-ID subset of an org's stored attribution, for webhook callers. */
export async function getOrgClickIds(
  organizationId: string,
): Promise<Pick<AdsAttribution, 'gclid' | 'gbraid' | 'wbraid'> | null> {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { attribution: true },
  });
  const attribution = org?.attribution as Record<string, unknown> | null;
  if (!attribution) return null;
  const pick = (k: string) =>
    typeof attribution[k] === 'string' ? (attribution[k] as string) : undefined;
  const out = { gclid: pick('gclid'), gbraid: pick('gbraid'), wbraid: pick('wbraid') };
  return out.gclid || out.gbraid || out.wbraid ? out : null;
}
