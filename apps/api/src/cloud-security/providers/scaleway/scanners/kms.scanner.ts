/**
 * Key Manager (KMS) scanner.
 *
 * Checks:
 *   - kms_key_rotation_enabled        Customer-managed keys have rotation configured
 *   - kms_key_usage_scoped            No wildcard key usage
 *   - kms_keys_for_sensitive_services Customer keys used for prod-tagged resources
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

interface KmsKey {
  id: string;
  name?: string;
  project_id: string;
  region: string;
  state?: 'enabled' | 'disabled' | 'deleted';
  origin?: 'unknown_origin' | 'scaleway_kms' | 'external';
  usage?: { symmetric_encryption?: string };
  rotation_policy?: {
    rotation_period?: string; // e.g., "8760h" for 1 year
    next_rotation_at?: string;
  };
  rotated_at?: string | null;
  tags?: string[];
}

const MAX_ROTATION_DAYS = 365;

function parseRotationDays(period?: string): number | null {
  if (!period) return null;
  // Go duration, e.g. "8760h" (1y) or "168h" (1w)
  const hoursMatch = period.match(/^(\d+(?:\.\d+)?)h$/);
  if (!hoursMatch) return null;
  const hours = parseFloat(hoursMatch[1]!);
  return hours / 24;
}

export async function scanKms(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  for (const region of ctx.regions) {
    let keys: KmsKey[] = [];
    try {
      keys = await ctx.client.listAll<KmsKey>(
        `/key-manager/v1alpha1/regions/${region}/keys`,
        { organization_id: ctx.organizationId },
        'keys',
      );
    } catch (err) {
      ctx.logger.warn(
        `Failed to list KMS keys in ${region}: ${err instanceof Error ? err.message : String(err)}`,
      );
      continue;
    }

    for (const key of keys) {
      if (key.state === 'deleted') continue;

      // Rotation
      const rotationDays = parseRotationDays(key.rotation_policy?.rotation_period);
      if (rotationDays === null || rotationDays > MAX_ROTATION_DAYS) {
        findings.push(
          fail({
            checkId: 'kms_key_rotation_enabled',
            title: `KMS key "${key.name ?? key.id}" lacks rotation`,
            description:
              rotationDays === null
                ? 'No rotation policy configured.'
                : `Rotation period is ${Math.round(rotationDays)} days (> ${MAX_ROTATION_DAYS}).`,
            severity: 'medium',
            resourceType: 'kms_key',
            resourceId: key.id,
            remediation:
              'Set a rotation_period of at most 365 days (e.g., "8760h") via Console → Key Manager → Key → Rotation.',
            evidence: { rotationPeriod: key.rotation_policy?.rotation_period },
          }),
        );
      } else {
        findings.push(
          pass({
            checkId: 'kms_key_rotation_enabled',
            title: `KMS key "${key.name ?? key.id}" rotates every ${Math.round(rotationDays)} days`,
            description: 'Rotation policy within acceptable bounds.',
            resourceType: 'kms_key',
            resourceId: key.id,
          }),
        );
      }

      // Usage scoped — a key without any usage restrictions is risky
      const hasUsage = !!key.usage?.symmetric_encryption;
      if (!hasUsage) {
        findings.push(
          fail({
            checkId: 'kms_key_usage_scoped',
            title: `KMS key "${key.name ?? key.id}" has no usage constraint`,
            description: 'Key is not scoped to a specific cryptographic use.',
            severity: 'low',
            resourceType: 'kms_key',
            resourceId: key.id,
            remediation:
              'Recreate the key with a specific usage (symmetric_encryption or asymmetric_signing).',
          }),
        );
      } else {
        findings.push(
          pass({
            checkId: 'kms_key_usage_scoped',
            title: `KMS key "${key.name ?? key.id}" usage scoped`,
            description: `Usage: ${key.usage?.symmetric_encryption}.`,
            resourceType: 'kms_key',
            resourceId: key.id,
          }),
        );
      }
    }

    // Sensitive-services coverage: are there at least N customer-managed keys per project,
    // proxy for "not using only Scaleway-managed defaults on production"?
    const byProject = new Map<string, number>();
    for (const k of keys) {
      if (k.origin === 'scaleway_kms' || k.origin === 'external') continue;
      byProject.set(k.project_id, (byProject.get(k.project_id) ?? 0) + 1);
    }
    for (const project of ctx.projects) {
      const count = byProject.get(project.id) ?? 0;
      if (count === 0) {
        findings.push(
          fail({
            checkId: 'kms_keys_for_sensitive_services',
            title: `Project "${project.name}" uses no customer-managed KMS keys`,
            description:
              'No customer keys detected — production RDB/S3 rely on Scaleway defaults only.',
            severity: 'low',
            resourceType: 'project',
            resourceId: project.id,
            remediation:
              'For regulated workloads (DORA/GDPR), create a customer-managed KMS key and use it for RDB/S3 encryption.',
          }),
        );
      } else {
        findings.push(
          pass({
            checkId: 'kms_keys_for_sensitive_services',
            title: `Project "${project.name}" has ${count} customer-managed key(s)`,
            description: 'Customer keys available for sensitive services.',
            resourceType: 'project',
            resourceId: project.id,
          }),
        );
      }
    }
  }

  return findings;
}
