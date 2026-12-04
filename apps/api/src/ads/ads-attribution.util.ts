import { db } from '@matproof/db';
import { Logger } from '@nestjs/common';

/**
 * Google Ads offline-conversion recording (ads-engine 2026-06).
 * Mirror of apps/app/src/lib/ads-attribution.ts for the NestJS API. Reads the
 * click IDs stored on Organization.attribution at signup and logs funnel
 * events to ads_conversions for the uploader cron. Never throws — billing
 * paths must not fail on conversion logging.
 */

const logger = new Logger('AdsAttribution');

export type AdsConversionEvent =
  | 'trial_start'
  | 'pentest_sub_start'
  | 'compliance_sub_start'
  | 'pentest_overage';

export async function recordAdsConversionForOrg(opts: {
  organizationId: string;
  eventName: AdsConversionEvent;
  sourceId: string;
  valueCents: number;
  currency?: string;
}): Promise<void> {
  try {
    const org = await db.organization.findUnique({
      where: { id: opts.organizationId },
      select: { attribution: true },
    });
    const attribution = org?.attribution as Record<string, unknown> | null;
    const pick = (k: string) =>
      attribution && typeof attribution[k] === 'string' ? (attribution[k] as string) : undefined;
    const gclid = pick('gclid');
    const gbraid = pick('gbraid');
    const wbraid = pick('wbraid');
    if (!gclid && !gbraid && !wbraid) return;

    await db.adsConversion.create({
      data: {
        organizationId: opts.organizationId,
        eventName: opts.eventName,
        sourceId: opts.sourceId,
        valueCents: opts.valueCents,
        currency: opts.currency ?? 'EUR',
        gclid,
        gbraid,
        wbraid,
      },
    });
  } catch (error) {
    // P2002 = duplicate (webhook retry / the app-side webhook already
    // recorded the same subscription) — expected, stay silent.
    const code = (error as { code?: string })?.code;
    if (code !== 'P2002') {
      logger.error(`failed to record ${opts.eventName} for org ${opts.organizationId}`, error);
    }
  }
}
