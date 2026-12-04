import { db, AnnexIvSyncStatus } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';
import {
  applyResult,
  runConnectorForConfig,
  addHours,
} from '../../annex-iv/connector-sync';

/**
 * Unattended Annex IV connector sync.
 *
 * This is what makes the technical file "living". Art. 11 requires the
 * documentation to be kept up to date throughout the system's lifecycle; a file
 * that only refreshes when someone remembers to press a button is stale by
 * default and current by accident.
 *
 * Runs every 6 hours and picks up whichever configs are due — the cadence is per
 * config (`syncIntervalHours`, default weekly), not per schedule, so a fast
 * moving system can be watched closely without dragging every other org's
 * registry calls up with it.
 *
 * On drift, the sync writes a change-ledger entry so the substantial
 * modification engine assesses it exactly as it would a human edit. A model
 * silently swapped in a registry is precisely the change a provider would
 * otherwise miss.
 */
export const annexIvConnectorSyncTask = schedules.task({
  id: 'annex-iv-connector-sync',
  cron: '0 */6 * * *',
  maxDuration: 1000 * 60 * 15,
  run: async (payload) => {
    const now = payload.timestamp ? new Date(payload.timestamp) : new Date();

    const due = await db.annexIvConnectorConfig.findMany({
      where: {
        enabled: true,
        OR: [{ nextSyncAt: null }, { nextSyncAt: { lte: now } }],
      },
      include: { aiSystem: { select: { id: true, name: true, organizationId: true } } },
      // Bounded so one pathological org cannot starve the rest of the run.
      take: 200,
      orderBy: { nextSyncAt: { sort: 'asc', nulls: 'first' } },
    });

    logger.info(`Annex IV connector sync: ${due.length} config(s) due`, {
      scheduledAt: payload.timestamp,
    });

    let synced = 0;
    let unchanged = 0;
    let failed = 0;

    for (const config of due) {
      try {
        const result = await runConnectorForConfig(config);
        const changed = await applyResult(config, result, now);

        if (changed) synced++;
        else unchanged++;

        await db.annexIvConnectorConfig.update({
          where: { id: config.id },
          data: {
            lastSyncedAt: now,
            lastSyncStatus: changed ? AnnexIvSyncStatus.success : AnnexIvSyncStatus.no_change,
            lastSyncError: null,
            consecutiveFailures: 0,
            nextSyncAt: addHours(now, config.syncIntervalHours),
          },
        });
      } catch (error) {
        failed++;
        const failures = config.consecutiveFailures + 1;
        const message = error instanceof Error ? error.message : String(error);

        // Exponential backoff capped at a week. A registry that has been down
        // for a day should not be retried every run, but we must not stop
        // retrying either — the config going quiet is itself a compliance
        // problem, so it stays enabled and keeps surfacing its failure.
        const backoffHours = Math.min(
          config.syncIntervalHours * 2 ** Math.min(failures, 6),
          24 * 7,
        );

        logger.error(`Annex IV sync failed for config ${config.id}`, {
          source: config.source,
          entityId: config.entityId,
          failures,
          error: message,
        });

        await db.annexIvConnectorConfig.update({
          where: { id: config.id },
          data: {
            lastSyncStatus: AnnexIvSyncStatus.failed,
            lastSyncError: message.slice(0, 1000),
            consecutiveFailures: failures,
            nextSyncAt: addHours(now, backoffHours),
          },
        });
      }
    }

    logger.info(
      `Annex IV connector sync complete: ${synced} updated, ${unchanged} unchanged, ${failed} failed`,
    );

    return { due: due.length, synced, unchanged, failed };
  },
});

