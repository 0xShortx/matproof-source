/**
 * Datadog Monitor Coverage Check
 *
 * Verifies that Datadog monitors exist and are in a healthy state.
 * DORA requires monitoring and alerting for ICT systems to detect
 * and respond to operational incidents.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';
import { DATADOG_REGIONS } from '../types';

interface DatadogMonitor {
  id: number;
  name: string;
  type: string;
  query: string;
  overall_state: 'Alert' | 'Warn' | 'No Data' | 'OK' | 'Unknown';
  message: string;
  tags: string[];
  created: string;
  modified: string;
  creator: {
    email: string;
    handle: string;
    name: string;
  };
  options: {
    notify_no_data: boolean;
    notify_audit: boolean;
    silenced: Record<string, unknown>;
  };
}

export const monitorCoverageCheck: IntegrationCheck = {
  id: 'monitor_coverage',
  name: 'Monitor Coverage',
  description:
    'Verify that Datadog monitors exist and are healthy for operational monitoring compliance',
  taskMapping: TASK_TEMPLATES.monitoringAlerting,
  defaultSeverity: 'medium',

  run: async (ctx) => {
    const region = ctx.credentials.region;
    const apiKey = ctx.credentials.apiKey;
    const applicationKey = ctx.credentials.applicationKey;

    if (!region || !apiKey || !applicationKey) {
      ctx.fail({
        title: 'Datadog credentials not configured',
        description:
          'Region, API key, or Application key is missing for the Datadog integration.',
        resourceType: 'integration',
        resourceId: 'datadog',
        severity: 'high',
        remediation:
          'Open the integration settings and provide your Datadog region, API key, and Application key.',
      });
      return;
    }

    const baseUrl = DATADOG_REGIONS[region];
    if (!baseUrl) {
      ctx.fail({
        title: 'Invalid Datadog region',
        description: `The configured Datadog region "${region}" is not recognized.`,
        resourceType: 'integration',
        resourceId: 'datadog',
        severity: 'high',
        remediation: `Select a valid Datadog region. Available regions: ${Object.keys(DATADOG_REGIONS).join(', ')}`,
      });
      return;
    }

    ctx.log(`Starting Datadog monitor coverage check (region: ${region})`);

    // Fetch monitors using raw fetch (custom auth headers)
    let monitors: DatadogMonitor[];
    try {
      const response = await fetch(`${baseUrl}/api/v1/monitor?page=0&page_size=100`, {
        headers: {
          'DD-API-KEY': apiKey,
          'DD-APPLICATION-KEY': applicationKey,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      monitors = (await response.json()) as DatadogMonitor[];
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch Datadog monitors',
        description: `Could not retrieve monitors from Datadog: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'datadog',
        severity: 'high',
        remediation:
          'Verify the API key and Application key are correct and have the monitors_read scope.',
        evidence: { error: errorMsg, region },
      });
      return;
    }

    ctx.log(`Found ${monitors.length} monitors`);

    if (monitors.length === 0) {
      ctx.fail({
        title: 'No Datadog monitors configured',
        description:
          'No monitors exist in Datadog. DORA requires active monitoring and alerting for ICT systems to ensure operational resilience.',
        resourceType: 'organization',
        resourceId: 'datadog',
        severity: 'high',
        remediation:
          '1. Go to Datadog > Monitors > New Monitor\n2. Create monitors for critical infrastructure metrics (CPU, memory, error rates)\n3. Configure notification channels (email, Slack, PagerDuty)\n4. Set appropriate thresholds and alert conditions',
        evidence: {
          monitorCount: 0,
          region,
          checkedAt: new Date().toISOString(),
        },
      });
      return;
    }

    // Analyze monitor health
    const monitorsByState: Record<string, DatadogMonitor[]> = {};
    for (const monitor of monitors) {
      const state = monitor.overall_state || 'Unknown';
      if (!monitorsByState[state]) {
        monitorsByState[state] = [];
      }
      monitorsByState[state].push(monitor);
    }

    const okMonitors = monitorsByState['OK'] || [];
    const alertMonitors = monitorsByState['Alert'] || [];
    const warnMonitors = monitorsByState['Warn'] || [];
    const noDataMonitors = monitorsByState['No Data'] || [];

    // Emit findings for monitors in alert state
    for (const monitor of alertMonitors) {
      ctx.fail({
        title: `Monitor in ALERT state: ${monitor.name}`,
        description: `Datadog monitor "${monitor.name}" is currently in alert state, indicating an active issue that needs attention.`,
        resourceType: 'monitor',
        resourceId: String(monitor.id),
        severity: 'high',
        remediation: `1. Investigate the alert in Datadog: ${baseUrl}/monitors/${monitor.id}\n2. Review the monitor query: ${monitor.query}\n3. Resolve the underlying issue\n4. Acknowledge the alert once resolved`,
        evidence: {
          monitorId: monitor.id,
          name: monitor.name,
          type: monitor.type,
          overallState: monitor.overall_state,
          query: monitor.query,
          tags: monitor.tags,
          created: monitor.created,
          modified: monitor.modified,
          checkedAt: new Date().toISOString(),
        },
      });
    }

    // Emit warnings for monitors with no data
    for (const monitor of noDataMonitors) {
      ctx.fail({
        title: `Monitor has no data: ${monitor.name}`,
        description: `Datadog monitor "${monitor.name}" is reporting "No Data", which may indicate a data collection issue.`,
        resourceType: 'monitor',
        resourceId: String(monitor.id),
        severity: 'medium',
        remediation: `1. Check that the monitored service is sending data to Datadog\n2. Verify the monitor query is correct: ${monitor.query}\n3. Check the Datadog Agent status on relevant hosts\n4. Review in Datadog: ${baseUrl}/monitors/${monitor.id}`,
        evidence: {
          monitorId: monitor.id,
          name: monitor.name,
          type: monitor.type,
          overallState: monitor.overall_state,
          query: monitor.query,
          notifyNoData: monitor.options?.notify_no_data,
          checkedAt: new Date().toISOString(),
        },
      });
    }

    // Overall summary
    ctx.pass({
      title: 'Datadog monitoring configuration review',
      description: `${monitors.length} monitor(s) configured: ${okMonitors.length} OK, ${warnMonitors.length} warning, ${alertMonitors.length} alerting, ${noDataMonitors.length} no data.`,
      resourceType: 'organization',
      resourceId: 'datadog',
      evidence: {
        region,
        totalMonitors: monitors.length,
        byState: {
          ok: okMonitors.length,
          warn: warnMonitors.length,
          alert: alertMonitors.length,
          noData: noDataMonitors.length,
        },
        monitorTypes: [
          ...new Set(monitors.map((m) => m.type)),
        ],
        monitors: monitors.map((m) => ({
          id: m.id,
          name: m.name,
          type: m.type,
          state: m.overall_state,
          tags: m.tags,
        })),
        checkedAt: new Date().toISOString(),
      },
    });

    ctx.log('Datadog monitor coverage check complete');
  },
};
