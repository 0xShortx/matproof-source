import { db } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';

import { runCloudPostureScan } from './run-cloud-posture-scan';

const BATCH_SIZE = 100;

/**
 * Daily orchestrator for Cloud Security Posture scans. Runs at 06:00 UTC
 * (offset from the SDK-based cloud-security cron at 05:00). For every active
 * cloud account whose org has the product entitlement, batch-triggers a
 * Prowler scan. Continuous scanning is the core of the "continuous compliance
 * evidence" pitch.
 */
export const cloudPostureSchedule = schedules.task({
  id: 'cloud-posture-schedule',
  cron: '0 6 * * *',
  maxDuration: 1000 * 60 * 10,
  run: async () => {
    // cloud-posture is a table-only module: gate on an active (non-expired)
    // Entitlement row, not the vestigial hasCloudSecurityAccess column.
    const accounts = await db.cloudAccount.findMany({
      where: {
        status: 'active',
        organization: {
          entitlements: {
            some: {
              moduleKey: 'cloud-posture',
              enabled: true,
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
          },
        },
      },
      select: { id: true, organizationId: true, name: true, accountId: true },
    });

    if (accounts.length === 0) {
      logger.info('cloud-posture-schedule: no active accounts to scan');
      return { triggered: 0 };
    }

    const payloads = accounts.map((a) => ({
      payload: {
        cloudAccountId: a.id,
        organizationId: a.organizationId,
        accountLabel: a.name ?? a.accountId,
      },
    }));

    for (let i = 0; i < payloads.length; i += BATCH_SIZE) {
      await runCloudPostureScan.batchTrigger(payloads.slice(i, i + BATCH_SIZE));
    }

    logger.info(`cloud-posture-schedule: triggered ${payloads.length} scans`);
    return { triggered: payloads.length };
  },
});
