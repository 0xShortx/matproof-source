import { db, isModuleKey, setEntitlement, type EntitlementSourceValue } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';

/**
 * Daily sweep: revoke entitlements whose trial has expired. Routes through
 * setEntitlement so the legacy boolean projection is flipped off too — for
 * legacy modules hasModule() reads the boolean (it doesn't self-expire), so
 * this cron is what actually ends a trial there.
 */
export const expireTrials = schedules.task({
  id: 'entitlement-expire-trials',
  cron: '0 2 * * *', // 02:00 UTC daily
  maxDuration: 1000 * 60 * 5,
  run: async () => {
    const expired = await db.entitlement.findMany({
      where: { enabled: true, expiresAt: { lte: new Date() } },
    });

    let revoked = 0;
    for (const ent of expired) {
      if (!isModuleKey(ent.moduleKey)) continue;
      // Stripe-managed access never carries a trial expiry; never touch it.
      if (ent.source === 'stripe') continue;
      await setEntitlement(db, ent.organizationId, ent.moduleKey, {
        enabled: false,
        source: ent.source as EntitlementSourceValue,
        note: ent.note,
        expiresAt: ent.expiresAt,
      });
      revoked++;
    }

    logger.info(`expire-trials: revoked ${revoked} expired entitlement(s)`);
    return { revoked };
  },
});
