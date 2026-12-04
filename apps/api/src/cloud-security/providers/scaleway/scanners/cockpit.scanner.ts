/**
 * Cockpit (audit logging) scanner.
 *
 * Checks:
 *   - cockpit_activated                Cockpit activated in org
 *   - cockpit_retention_set            Log retention >= 90 days
 *   - cockpit_alerts_configured        Alert rules exist for critical events
 *   - cockpit_data_sources_scoped      Ingesting from all production projects
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

const MIN_RETENTION_DAYS = 90;

interface Cockpit {
  project_id?: string;
  status?: 'activated' | 'activating' | 'unknown' | 'deactivating';
  endpoints?: {
    metrics_url?: string;
    logs_url?: string;
    alertmanager_url?: string;
    grafana_url?: string;
  };
  managed_alerts_enabled?: boolean;
  plan?: string;
}

interface CockpitDataSource {
  id: string;
  project_id: string;
  name?: string;
  type?: 'metrics' | 'logs' | 'traces';
  retention_days?: number;
}

interface CockpitAlertRule {
  id?: string;
  name?: string;
  enabled?: boolean;
  rule?: string;
}

export async function scanCockpit(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  // Cockpit is a single resource per project. Scaleway returns 404 on the list
  // endpoint when no Cockpit is activated in the org — treat that as a clear
  // "not activated" signal rather than an error.
  let cockpits: Cockpit[] = [];
  try {
    cockpits = await ctx.client.listAll<Cockpit>(
      '/cockpit/v1beta1/cockpits',
      { organization_id: ctx.organizationId },
      'cockpits',
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes('404')) {
      ctx.logger.warn(`Failed to list Cockpits: ${msg}`);
      return findings;
    }
    // 404 → Cockpit not activated. Fall through to the not-activated branch.
  }

  if (cockpits.length === 0 || cockpits.every((c) => c.status !== 'activated')) {
    findings.push(
      fail({
        checkId: 'cockpit_activated',
        title: 'Cockpit is not activated',
        description:
          'No activated Cockpit found in the organization. Without Cockpit, there is no centralized logging or alerting.',
        severity: 'high',
        resourceType: 'cockpit',
        resourceId: ctx.organizationId,
        remediation:
          'Activate Cockpit via Console → Observability → Cockpit → Activate. Required for DORA / NIS2 / ISO 27001 A.8.15 logging controls.',
      }),
    );
    return findings;
  }

  for (const cockpit of cockpits) {
    findings.push(
      pass({
        checkId: 'cockpit_activated',
        title: `Cockpit activated for project ${cockpit.project_id}`,
        description: `Cockpit status: ${cockpit.status}, plan: ${cockpit.plan}.`,
        resourceType: 'cockpit',
        resourceId: cockpit.project_id ?? 'unknown',
        evidence: { plan: cockpit.plan, endpoints: cockpit.endpoints },
      }),
    );

    // Retention
    try {
      const sources = await ctx.client.listAll<CockpitDataSource>(
        '/cockpit/v1beta1/data-sources',
        { project_id: cockpit.project_id, origin: 'custom' },
        'data_sources',
      );
      const below = sources.filter(
        (s) => (s.retention_days ?? 0) < MIN_RETENTION_DAYS,
      );
      if (below.length > 0) {
        findings.push(
          fail({
            checkId: 'cockpit_retention_set',
            title: `Cockpit retention below ${MIN_RETENTION_DAYS} days`,
            description: `${below.length} data source(s) have retention <${MIN_RETENTION_DAYS} days.`,
            severity: 'medium',
            resourceType: 'cockpit_data_source',
            resourceId: cockpit.project_id ?? 'unknown',
            remediation: `Raise retention to at least ${MIN_RETENTION_DAYS} days per source.`,
            evidence: {
              sources: below.map((s) => ({ id: s.id, days: s.retention_days })),
            },
          }),
        );
      } else if (sources.length > 0) {
        findings.push(
          pass({
            checkId: 'cockpit_retention_set',
            title: `Cockpit retention ≥ ${MIN_RETENTION_DAYS} days`,
            description: 'All data sources meet retention minimum.',
            resourceType: 'cockpit_data_source',
            resourceId: cockpit.project_id ?? 'unknown',
          }),
        );
      }

      // Data source scoping: expect at least one source per in-scope project
      const expectedProjectIds = ctx.projects.map((p) => p.id);
      const sourcedProjectIds = new Set(sources.map((s) => s.project_id));
      const missing = expectedProjectIds.filter((id) => !sourcedProjectIds.has(id));
      if (missing.length > 0) {
        findings.push(
          fail({
            checkId: 'cockpit_data_sources_scoped',
            title: 'Cockpit missing data sources for some projects',
            description: `${missing.length} project(s) have no Cockpit data source.`,
            severity: 'medium',
            resourceType: 'cockpit',
            resourceId: cockpit.project_id ?? 'unknown',
            remediation:
              'Add a Cockpit data source per project you want observed — Console → Cockpit → Data sources → Create.',
            evidence: { missingProjectIds: missing },
          }),
        );
      } else if (expectedProjectIds.length > 0) {
        findings.push(
          pass({
            checkId: 'cockpit_data_sources_scoped',
            title: 'Cockpit ingests from all in-scope projects',
            description: `Sources cover ${expectedProjectIds.length} project(s).`,
            resourceType: 'cockpit',
            resourceId: cockpit.project_id ?? 'unknown',
          }),
        );
      }
    } catch (err) {
      ctx.logger.warn(
        `Failed to evaluate Cockpit data sources: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    // Alerts
    try {
      const alerts = await ctx.client.listAll<CockpitAlertRule>(
        '/cockpit/v1beta1/rules',
        { project_id: cockpit.project_id },
        'rules',
      );
      const enabled = alerts.filter((a) => a.enabled !== false);
      if (enabled.length === 0) {
        findings.push(
          fail({
            checkId: 'cockpit_alerts_configured',
            title: 'No Cockpit alert rules configured',
            description: 'No enabled alert rules — security-relevant events will go unnoticed.',
            severity: 'medium',
            resourceType: 'cockpit',
            resourceId: cockpit.project_id ?? 'unknown',
            remediation:
              'Add alert rules for IAM policy changes, DB deletion, public-IP allocation, and failed logins.',
          }),
        );
      } else {
        findings.push(
          pass({
            checkId: 'cockpit_alerts_configured',
            title: `${enabled.length} Cockpit alert rule(s) enabled`,
            description: 'At least one alert rule is active.',
            resourceType: 'cockpit',
            resourceId: cockpit.project_id ?? 'unknown',
            evidence: { alertCount: enabled.length },
          }),
        );
      }
    } catch (err) {
      // Alert rules endpoint may not be available on all plans; don't hard-fail
      ctx.logger.warn(
        `Cockpit alert rules query failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return findings;
}
