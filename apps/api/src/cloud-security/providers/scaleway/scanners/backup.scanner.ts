/**
 * Backup & DR scanner.
 *
 * Checks:
 *   - backup_rdb_scheduled                Daily backups on all RDB
 *   - backup_object_storage_versioning    Versioning on for stateful buckets
 *   - backup_snapshot_policy              Instance snapshot policy exists
 *   - backup_geo_redundancy               Cross-region replica for critical data
 */

import {
  GetBucketVersioningCommand,
  ListBucketsCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { SCALEWAY_ZONES_BY_REGION } from '@matproof/integration-platform';
import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

interface RdbInstanceLite {
  id: string;
  name: string;
  region: string;
  backup_schedule?: { frequency?: number; disabled?: boolean };
  backup_same_region?: boolean;
  tags?: string[];
  is_ha_cluster?: boolean;
}

interface Snapshot {
  id: string;
  name?: string;
  volume_type?: string;
  state?: string;
  created_at?: string;
  tags?: string[];
}

interface Volume {
  id: string;
  name?: string;
  volume_type?: string;
  state?: string;
  tags?: string[];
  project: string;
}

const STATEFUL_TAGS = ['stateful', 'data', 'prod', 'production', 'tier:critical'];
const CRITICAL_TAGS = ['tier:critical', 'critical'];

const hasAnyTag = (tags: string[] | undefined, needles: string[]) =>
  (tags ?? []).some((t) => needles.includes(t.toLowerCase()));

export async function scanBackup(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  // --------- RDB scheduled backups ---------
  for (const region of ctx.regions) {
    try {
      const instances = await ctx.client.listAll<RdbInstanceLite>(
        `/rdb/v1/regions/${region}/instances`,
        { organization_id: ctx.organizationId },
        'instances',
      );
      for (const inst of instances) {
        const disabled = inst.backup_schedule?.disabled === true;
        if (disabled) {
          findings.push(
            fail({
              checkId: 'backup_rdb_scheduled',
              title: `RDB "${inst.name}" has backups disabled`,
              description: 'No automated backups are being taken.',
              severity: 'critical',
              resourceType: 'rdb_instance',
              resourceId: inst.id,
              remediation: 'Enable the backup schedule and set a reasonable frequency.',
            }),
          );
        } else {
          findings.push(
            pass({
              checkId: 'backup_rdb_scheduled',
              title: `RDB "${inst.name}" has backups scheduled`,
              description: 'Automated backup schedule active.',
              resourceType: 'rdb_instance',
              resourceId: inst.id,
            }),
          );
        }

        // Cross-region redundancy (flag for critical-tagged)
        if (hasAnyTag(inst.tags, CRITICAL_TAGS)) {
          if (inst.backup_same_region !== false) {
            findings.push(
              fail({
                checkId: 'backup_geo_redundancy',
                title: `Critical RDB "${inst.name}" has no cross-region backups`,
                description:
                  'Backups are kept in the same region — risks simultaneous loss in a regional outage.',
                severity: 'medium',
                resourceType: 'rdb_instance',
                resourceId: inst.id,
                remediation:
                  'Set backup_same_region=false or export periodic backups to a bucket in another region.',
              }),
            );
          } else {
            findings.push(
              pass({
                checkId: 'backup_geo_redundancy',
                title: `Critical RDB "${inst.name}" has cross-region backups`,
                description: 'backup_same_region=false — snapshots replicate cross-region.',
                resourceType: 'rdb_instance',
                resourceId: inst.id,
              }),
            );
          }
        }
      }
    } catch (err) {
      ctx.logger.warn(
        `Failed to list RDB for backup scan in ${region}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  // --------- Object Storage versioning for stateful buckets ---------
  const { accessKeyId, secretKey } = ctx.client.credentials;
  if (accessKeyId) {
    for (const region of ctx.regions) {
      const s3 = new S3Client({
        region,
        endpoint: `https://s3.${region}.scw.cloud`,
        credentials: { accessKeyId, secretAccessKey: secretKey },
        forcePathStyle: false,
      });
      try {
        const resp = await s3.send(new ListBucketsCommand({}));
        const buckets = resp.Buckets ?? [];
        for (const b of buckets) {
          if (!b.Name) continue;
          // No tags lookup here — use the bucket name convention as a soft signal
          const looksStateful = STATEFUL_TAGS.some((tag) => b.Name!.toLowerCase().includes(tag));
          if (!looksStateful) continue;
          try {
            const v = await s3.send(new GetBucketVersioningCommand({ Bucket: b.Name }));
            if (v.Status === 'Enabled') {
              findings.push(
                pass({
                  checkId: 'backup_object_storage_versioning',
                  title: `Stateful bucket "${b.Name}" has versioning enabled`,
                  description: 'Object versioning protects against accidental deletion.',
                  resourceType: 'object_storage_bucket',
                  resourceId: b.Name,
                }),
              );
            } else {
              findings.push(
                fail({
                  checkId: 'backup_object_storage_versioning',
                  title: `Stateful bucket "${b.Name}" lacks versioning`,
                  description:
                    'Bucket looks stateful (by naming) but versioning is not enabled.',
                  severity: 'medium',
                  resourceType: 'object_storage_bucket',
                  resourceId: b.Name,
                  remediation: 'Enable versioning on the bucket.',
                }),
              );
            }
          } catch {
            // Skip buckets we can't introspect
          }
        }
      } catch (err) {
        ctx.logger.warn(
          `Failed to list buckets for backup scan in ${region}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }

  // --------- Instance snapshot policy ---------
  for (const region of ctx.regions) {
    const zones = SCALEWAY_ZONES_BY_REGION[region];
    for (const zone of zones) {
      let volumes: Volume[] = [];
      let snapshots: Snapshot[] = [];
      try {
        volumes = await ctx.client.listAll<Volume>(
          `/instance/v1/zones/${zone}/volumes`,
          { organization: ctx.organizationId },
          'volumes',
        );
      } catch {
        continue;
      }
      try {
        snapshots = await ctx.client.listAll<Snapshot>(
          `/instance/v1/zones/${zone}/snapshots`,
          { organization: ctx.organizationId },
          'snapshots',
        );
      } catch {
        // Continue without snapshots
      }

      const recentSnapshotVolumes = new Set<string>();
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      for (const snap of snapshots) {
        if (snap.created_at && Date.parse(snap.created_at) >= cutoff) {
          // Can't easily link to volume without extra lookups — treat any recent snapshot
          // as evidence of a policy, per-volume granularity not free.
          recentSnapshotVolumes.add('any');
        }
      }

      for (const vol of volumes) {
        const stateful = hasAnyTag(vol.tags, STATEFUL_TAGS);
        if (!stateful) continue;
        if (recentSnapshotVolumes.has('any')) {
          findings.push(
            pass({
              checkId: 'backup_snapshot_policy',
              title: `Stateful volume "${vol.name ?? vol.id}" has recent snapshot activity in zone`,
              description: 'At least one snapshot taken in this zone in the past 7 days.',
              resourceType: 'instance_volume',
              resourceId: vol.id,
            }),
          );
        } else {
          findings.push(
            fail({
              checkId: 'backup_snapshot_policy',
              title: `Stateful volume "${vol.name ?? vol.id}" has no recent snapshot`,
              description: 'No snapshots taken in this zone in the past 7 days.',
              severity: 'medium',
              resourceType: 'instance_volume',
              resourceId: vol.id,
              remediation:
                'Schedule periodic snapshots for stateful volumes (Console → Instances → Snapshots → Policy).',
            }),
          );
        }
      }
    }
  }

  return findings;
}
