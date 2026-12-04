import { db, LeiVerificationStatus, EsgEventType } from '@matproof/db';
import { logger, task } from '@trigger.dev/sdk';

/**
 * Verify a vendor's LEI code against the GLEIF registry.
 * Called when a vendor is created or their LEI code changes.
 *
 * GLEIF API: https://api.gleif.org/api/v1/lei-records/{lei}
 * Free, no authentication required.
 * Coverage: 2.5M+ legal entities globally.
 */
export const leiVerificationTask = task({
  id: 'csrd-lei-verification',
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 15_000,
    randomize: true,
  },
  run: async (payload: { vendorId: string; leiCode: string }) => {
    const { vendorId, leiCode } = payload;

    logger.info(`Verifying LEI ${leiCode} for vendor ${vendorId}`);

    const url = `https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(leiCode)}`;

    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.api+json' },
    });

    let status: LeiVerificationStatus;
    let leiData: Record<string, unknown> | null = null;

    if (response.status === 404) {
      status = LeiVerificationStatus.invalid;
      logger.warn(`LEI ${leiCode} not found in GLEIF registry`);
    } else if (!response.ok) {
      throw new Error(`GLEIF API error ${response.status}`);
    } else {
      const json = await response.json() as {
        data: {
          attributes: {
            registration?: { status?: string };
            entity?: { legalName?: { name?: string }; status?: string };
          };
        };
      };

      leiData = json.data?.attributes ?? null;
      const registrationStatus = leiData?.registration as { status?: string } | undefined;

      status = registrationStatus?.status === 'LAPSED'
        ? LeiVerificationStatus.lapsed
        : LeiVerificationStatus.verified;
    }

    // Upsert ESG profile with verification result
    await db.vendorEsgProfile.upsert({
      where: { vendorId },
      create: {
        vendorId,
        leiVerifiedAt: new Date(),
        leiVerificationStatus: status,
        leiData: leiData ?? undefined,
      },
      update: {
        leiVerifiedAt: new Date(),
        leiVerificationStatus: status,
        leiData: leiData ?? undefined,
      },
    });

    // Write immutable audit log
    await db.esgMonitoringLog.create({
      data: {
        vendorId,
        eventType:
          status === LeiVerificationStatus.verified
            ? EsgEventType.lei_verified
            : EsgEventType.lei_invalid,
        summary: `LEI ${leiCode}: ${status}`,
        data: { leiCode, status, leiData },
        source: 'gleif_api',
      },
    });

    return { vendorId, leiCode, status };
  },
});
