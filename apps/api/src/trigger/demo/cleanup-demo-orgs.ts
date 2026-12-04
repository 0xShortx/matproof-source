import { db } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';
import { cleanupExpiredDemoOrgs } from '../../demo-sandbox/demo-sandbox.cleanup';

/**
 * Daily: delete demo sandboxes whose `demoExpiresAt` has passed (7 days after
 * creation), plus their synthetic demo users. Uses the same purge-audit-chain
 * + delete-org transaction as the account-closure processor. The demo
 * template has `demoExpiresAt = null` and can never match.
 */
export const cleanupDemoOrgs = schedules.task({
  id: 'cleanup-demo-orgs',
  cron: '30 3 * * *', // 03:30 UTC daily
  maxDuration: 1000 * 60 * 15,
  run: async () => {
    const result = await cleanupExpiredDemoOrgs(db, new Date(), (msg, data) => logger.info(msg, data));
    logger.info(`cleanup-demo-orgs: deleted ${result.deleted}, failed ${result.failed}`);
    return result;
  },
});
