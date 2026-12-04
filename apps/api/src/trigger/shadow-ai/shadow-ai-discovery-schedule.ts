import { db, hasModule } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';
import { runEndpointDiscoveryForOrg } from '../../shadow-ai/endpoint-discovery';

/**
 * Daily endpoint shadow-AI discovery. For every org with the
 * shadow-ai-discovery entitlement, classifies the installed-app inventory the
 * device agent already collects and refreshes the device-sourced
 * ShadowAiSignal rows. Cheap + DB-only (no external calls), so the per-org
 * work runs inline. Runs at 06:30 UTC, after the agent's 6h inventory pulse.
 *
 * OAuth-sourced discovery (Workspace/Entra) is a separate task added with the
 * connector — this schedule covers source=device only.
 */
export const shadowAiDiscoverySchedule = schedules.task({
  id: 'shadow-ai-discovery-schedule',
  cron: '30 6 * * *',
  maxDuration: 1000 * 60 * 20,
  run: async (payload) => {
    logger.info('Starting daily shadow-AI endpoint discovery', {
      scheduledAt: payload.timestamp,
    });

    // Orgs that have ANY installed-app inventory — narrow the entitlement
    // check to those (most orgs won't have the device agent deployed).
    const orgRows = await db.organization.findMany({
      where: { devices: { some: { installedApps: { some: {} } } } },
      select: { id: true },
    });

    let processed = 0;
    let toolsFound = 0;
    for (const { id: organizationId } of orgRows) {
      if (!(await hasModule(db, organizationId, 'shadow-ai-discovery'))) continue;
      try {
        const res = await runEndpointDiscoveryForOrg(db, organizationId);
        processed++;
        toolsFound += res.toolsFound;
      } catch (error) {
        logger.error('Shadow-AI endpoint discovery failed for org', {
          organizationId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    logger.info('Shadow-AI endpoint discovery complete', {
      orgsProcessed: processed,
      toolsFound,
    });
    return { success: true, orgsProcessed: processed, toolsFound };
  },
});
