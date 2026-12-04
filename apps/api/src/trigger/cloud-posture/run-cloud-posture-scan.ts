import { db } from '@matproof/db';
import { logger, tags, task } from '@trigger.dev/sdk';

/**
 * Worker task: trigger a Prowler scan for a single cloud account, invoked by
 * the cloud-posture-schedule orchestrator. Calls the internal scan endpoint
 * (shared-secret guarded) rather than re-implementing credential decryption.
 *
 * Following the cloud-security pattern: catch all errors and return
 * { success: false } instead of throwing, to avoid retry noise.
 */
export const runCloudPostureScan = task({
  id: 'run-cloud-posture-scan',
  maxDuration: 1000 * 60 * 2, // engine is async + webhooks back; this just kicks it off
  run: async (payload: {
    cloudAccountId: string;
    organizationId: string;
    accountLabel?: string;
  }) => {
    const { cloudAccountId, organizationId, accountLabel } = payload;
    await tags.add([`org:${organizationId}`, `account:${cloudAccountId}`]);

    const account = await db.cloudAccount.findUnique({
      where: { id: cloudAccountId },
      select: { id: true, status: true },
    });
    if (!account) {
      logger.warn(`Cloud account not found: ${cloudAccountId}`);
      return { success: false, error: 'Cloud account not found' };
    }
    if (account.status !== 'active') {
      logger.info(`Skipping inactive cloud account: ${cloudAccountId}`);
      return { success: true, skipped: true };
    }

    const apiUrl = process.env.BASE_URL || 'http://localhost:3333';
    const internalSecret = process.env.CLOUD_POSTURE_INTERNAL_SECRET;
    if (!internalSecret) {
      logger.error('CLOUD_POSTURE_INTERNAL_SECRET is not set — cannot run scheduled scan');
      return { success: false, error: 'internal secret not configured' };
    }

    try {
      const response = await fetch(
        `${apiUrl}/v1/cloud-posture/internal/scan/${cloudAccountId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-organization-id': organizationId,
            'x-internal-secret': internalSecret,
          },
        },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
        const error = data.error || data.message || `status ${response.status}`;
        logger.warn(`Cloud posture scan failed for ${accountLabel ?? cloudAccountId}`, { error });
        return { success: false, error };
      }
      const result = (await response.json()) as { id: string; status: string };
      logger.info(`Cloud posture scan started`, { scanId: result.id, cloudAccountId });
      return { success: true, scanId: result.id };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Error starting cloud posture scan for ${cloudAccountId}`, { error: message });
      return { success: false, error: message };
    }
  },
});
