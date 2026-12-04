/**
 * Managed Database (RDB) scanner.
 *
 * Checks:
 *   - rdb_encryption_at_rest       All RDB instances HA or explicit encryption
 *   - rdb_tls_required             Endpoints require TLS
 *   - rdb_public_endpoint_disabled No public endpoints
 *   - rdb_backup_retention         Retention >= 7 days
 *   - rdb_ha_for_critical          Critical-tier DBs have is_ha_cluster=true
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

// -----------------------------------------------------------------------------
// Scaleway RDB types
// -----------------------------------------------------------------------------

interface RdbInstance {
  id: string;
  name: string;
  region: string;
  project_id: string;
  organization_id?: string;
  status: string;
  engine: string;
  is_ha_cluster?: boolean;
  backup_schedule?: {
    frequency?: number;
    retention?: number;
    disabled?: boolean;
  };
  backup_same_region?: boolean;
  endpoints?: RdbEndpoint[];
  settings?: Array<{ name: string; value: string }>;
  tags?: string[];
  encryption_at_rest?: boolean;
}

interface RdbEndpoint {
  id: string;
  ip?: string;
  port?: number;
  name?: string;
  hostname?: string;
  private_network?: {
    private_network_id: string;
    service_ip?: string;
  } | null;
  load_balancer?: Record<string, unknown> | null;
  direct_access?: Record<string, unknown> | null;
}

const MIN_BACKUP_RETENTION_DAYS = 7;
const PROD_TAGS = ['env:prod', 'prod', 'production', 'tier:critical'];

const hasProdTag = (tags: string[] | undefined): boolean =>
  (tags ?? []).some((t) => PROD_TAGS.includes(t.toLowerCase()));

// -----------------------------------------------------------------------------
// Checks
// -----------------------------------------------------------------------------

function checkEncryptionAtRest(inst: RdbInstance): SecurityFinding {
  const haOrEncrypted = inst.is_ha_cluster === true || inst.encryption_at_rest === true;
  if (haOrEncrypted) {
    return pass({
      checkId: 'rdb_encryption_at_rest',
      title: `RDB "${inst.name}" has encryption-equivalent guarantee`,
      description:
        'Either is_ha_cluster=true (Scaleway SLA implies encryption at rest) or encryption_at_rest explicitly true.',
      resourceType: 'rdb_instance',
      resourceId: inst.id,
      evidence: { isHa: inst.is_ha_cluster, encryptionAtRest: inst.encryption_at_rest },
    });
  }
  return fail({
    checkId: 'rdb_encryption_at_rest',
    title: `RDB "${inst.name}" lacks encryption-at-rest signal`,
    description:
      'Instance is not HA and does not report encryption_at_rest. Scaleway encrypts HA clusters by default; single-node DEV1 instances may not be encrypted.',
    severity: 'high',
    resourceType: 'rdb_instance',
    resourceId: inst.id,
    remediation:
      'Upgrade to an HA cluster (Console → Database → Cluster settings), or move to a node type that enables encryption at rest.',
    evidence: { engine: inst.engine, isHa: inst.is_ha_cluster },
  });
}

function checkTlsRequired(inst: RdbInstance): SecurityFinding {
  // RDB exposes TLS via a connection-level setting. Scaleway PostgreSQL defaults to
  // ssl=on for the server but clients may still connect without TLS. We flag instances
  // that don't have the `force_ssl` setting enabled (Postgres-specific).
  const forceSsl = (inst.settings ?? []).find(
    (s) => s.name === 'force_ssl' || s.name === 'require_secure_transport',
  );
  const enforced = forceSsl?.value === 'true' || forceSsl?.value === '1' || forceSsl?.value === 'ON';
  if (enforced) {
    return pass({
      checkId: 'rdb_tls_required',
      title: `RDB "${inst.name}" enforces TLS`,
      description: `${forceSsl?.name}=${forceSsl?.value}.`,
      resourceType: 'rdb_instance',
      resourceId: inst.id,
    });
  }
  return fail({
    checkId: 'rdb_tls_required',
    title: `RDB "${inst.name}" does not enforce TLS`,
    description:
      'No explicit force_ssl/require_secure_transport setting. Clients may still connect unencrypted.',
    severity: 'high',
    resourceType: 'rdb_instance',
    resourceId: inst.id,
    remediation:
      'In Console → Database → Settings, set force_ssl=true (PostgreSQL) or require_secure_transport=ON (MySQL).',
    evidence: { engine: inst.engine, settings: inst.settings },
  });
}

function checkPublicEndpointDisabled(inst: RdbInstance): SecurityFinding {
  const endpoints = inst.endpoints ?? [];
  const publicEndpoints = endpoints.filter(
    (e) => !e.private_network && !e.load_balancer && e.ip,
  );
  if (publicEndpoints.length === 0) {
    return pass({
      checkId: 'rdb_public_endpoint_disabled',
      title: `RDB "${inst.name}" has no public endpoint`,
      description: 'All endpoints are on Private Networks or load balancers.',
      resourceType: 'rdb_instance',
      resourceId: inst.id,
      evidence: { endpointCount: endpoints.length },
    });
  }
  return fail({
    checkId: 'rdb_public_endpoint_disabled',
    title: `RDB "${inst.name}" exposes a public endpoint`,
    description: `${publicEndpoints.length} endpoint(s) reachable from the public internet.`,
    severity: 'high',
    resourceType: 'rdb_instance',
    resourceId: inst.id,
    remediation:
      'Attach the RDB to a Private Network and delete the public endpoint (Console → Database → Endpoints).',
    evidence: { publicEndpoints: publicEndpoints.map((e) => ({ id: e.id, ip: e.ip })) },
  });
}

function checkBackupRetention(inst: RdbInstance): SecurityFinding {
  const schedule = inst.backup_schedule;
  const disabled = schedule?.disabled === true;
  const retention = schedule?.retention ?? 0;
  if (disabled) {
    return fail({
      checkId: 'rdb_backup_retention',
      title: `RDB "${inst.name}" has backups disabled`,
      description: 'No automated backups are being taken.',
      severity: 'critical',
      resourceType: 'rdb_instance',
      resourceId: inst.id,
      remediation:
        'Enable the backup schedule in Console → Database → Backups and set retention ≥ 7 days.',
    });
  }
  if (retention < MIN_BACKUP_RETENTION_DAYS) {
    return fail({
      checkId: 'rdb_backup_retention',
      title: `RDB "${inst.name}" backup retention too short`,
      description: `Retention is ${retention} days; compliance minimum is ${MIN_BACKUP_RETENTION_DAYS}.`,
      severity: 'medium',
      resourceType: 'rdb_instance',
      resourceId: inst.id,
      remediation: `Increase retention to at least ${MIN_BACKUP_RETENTION_DAYS} days.`,
      evidence: { retention },
    });
  }
  return pass({
    checkId: 'rdb_backup_retention',
    title: `RDB "${inst.name}" backup retention ≥ ${MIN_BACKUP_RETENTION_DAYS} days`,
    description: `Retention: ${retention} days.`,
    resourceType: 'rdb_instance',
    resourceId: inst.id,
    evidence: { retention },
  });
}

function checkHaForCritical(inst: RdbInstance): SecurityFinding | null {
  if (!hasProdTag(inst.tags)) return null;
  if (inst.is_ha_cluster) {
    return pass({
      checkId: 'rdb_ha_for_critical',
      title: `Critical RDB "${inst.name}" is HA`,
      description: 'Production-tagged database is configured as high-availability cluster.',
      resourceType: 'rdb_instance',
      resourceId: inst.id,
    });
  }
  return fail({
    checkId: 'rdb_ha_for_critical',
    title: `Critical RDB "${inst.name}" is not HA`,
    description: 'Production-tagged database runs as a single node — no automatic failover.',
    severity: 'high',
    resourceType: 'rdb_instance',
    resourceId: inst.id,
    remediation:
      'Upgrade to an HA cluster or drop the `prod`/`tier:critical` tag if single-node is intentional.',
    evidence: { tags: inst.tags },
  });
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------

export async function scanRdb(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  for (const region of ctx.regions) {
    let instances: RdbInstance[] = [];
    try {
      instances = await ctx.client.listAll<RdbInstance>(
        `/rdb/v1/regions/${region}/instances`,
        { organization_id: ctx.organizationId },
        'instances',
      );
    } catch (err) {
      ctx.logger.warn(
        `Failed to list RDB instances in ${region}: ${err instanceof Error ? err.message : String(err)}`,
      );
      continue;
    }
    for (const inst of instances) {
      findings.push(checkEncryptionAtRest(inst));
      findings.push(checkTlsRequired(inst));
      findings.push(checkPublicEndpointDisabled(inst));
      findings.push(checkBackupRetention(inst));
      const ha = checkHaForCritical(inst);
      if (ha) findings.push(ha);
    }
  }

  return findings;
}
