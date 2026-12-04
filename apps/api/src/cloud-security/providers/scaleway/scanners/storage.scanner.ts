/**
 * Object Storage scanner (Scaleway S3-compatible).
 *
 * Checks:
 *   - s3_bucket_public_access_blocked   No public ACL / policy
 *   - s3_bucket_encryption              Default encryption set
 *   - s3_bucket_versioning              Versioning on for sensitive/prod buckets
 *   - s3_bucket_lifecycle               Lifecycle policy present on long-lived buckets
 *   - s3_bucket_logging                 Access logging on for sensitive buckets
 */

import {
  GetBucketAclCommand,
  GetBucketEncryptionCommand,
  GetBucketLifecycleConfigurationCommand,
  GetBucketLoggingCommand,
  GetBucketPolicyStatusCommand,
  GetBucketTaggingCommand,
  GetBucketVersioningCommand,
  ListBucketsCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

const SENSITIVE_TAG_VALUES = ['sensitive', 'prod', 'production', 'tier:critical'];
const LONG_LIVED_AGE_DAYS = 90;

interface BucketSummary {
  name: string;
  createdAt?: Date;
  region: string;
}

function createS3Client(region: string, accessKeyId: string, secretKey: string): S3Client {
  return new S3Client({
    region,
    endpoint: `https://s3.${region}.scw.cloud`,
    credentials: { accessKeyId, secretAccessKey: secretKey },
    forcePathStyle: false,
  });
}

async function getBucketTags(client: S3Client, bucket: string): Promise<Record<string, string>> {
  try {
    const resp = await client.send(new GetBucketTaggingCommand({ Bucket: bucket }));
    const out: Record<string, string> = {};
    for (const t of resp.TagSet ?? []) {
      if (t.Key) out[t.Key.toLowerCase()] = (t.Value ?? '').toLowerCase();
    }
    return out;
  } catch {
    return {};
  }
}

function isSensitive(tags: Record<string, string>): boolean {
  const values = Object.values(tags);
  return values.some((v) => SENSITIVE_TAG_VALUES.includes(v));
}

// -----------------------------------------------------------------------------
// Individual checks
// -----------------------------------------------------------------------------

async function checkPublicAccess(
  client: S3Client,
  bucket: BucketSummary,
): Promise<SecurityFinding> {
  try {
    const [aclResp, policyResp] = await Promise.all([
      client.send(new GetBucketAclCommand({ Bucket: bucket.name })),
      client
        .send(new GetBucketPolicyStatusCommand({ Bucket: bucket.name }))
        .catch(() => ({ PolicyStatus: { IsPublic: false } })),
    ]);

    const aclGrantsPublic = (aclResp.Grants ?? []).some((g) => {
      const uri = g.Grantee?.URI ?? '';
      return (
        uri.includes('AllUsers') ||
        uri.includes('AuthenticatedUsers') ||
        uri.includes('global/AllUsers')
      );
    });
    const policyPublic = policyResp.PolicyStatus?.IsPublic === true;

    if (aclGrantsPublic || policyPublic) {
      return fail({
        checkId: 's3_bucket_public_access_blocked',
        title: `Bucket "${bucket.name}" is public`,
        description: `ACL public: ${aclGrantsPublic}, policy public: ${policyPublic}.`,
        severity: 'critical',
        resourceType: 'object_storage_bucket',
        resourceId: bucket.name,
        remediation:
          'Remove public grants from ACL (Console → Object Storage → Bucket → Permissions) and remove any `*` principals from the bucket policy.',
        evidence: { aclGrantsPublic, policyPublic },
      });
    }
    return pass({
      checkId: 's3_bucket_public_access_blocked',
      title: `Bucket "${bucket.name}" is private`,
      description: 'No public grants in ACL or bucket policy.',
      resourceType: 'object_storage_bucket',
      resourceId: bucket.name,
    });
  } catch (err) {
    return fail({
      checkId: 's3_bucket_public_access_blocked',
      title: `Could not verify public access on "${bucket.name}"`,
      description:
        err instanceof Error ? err.message : 'Failed to fetch ACL or policy status.',
      severity: 'low',
      resourceType: 'object_storage_bucket',
      resourceId: bucket.name,
      remediation:
        'Ensure the IAM key has ObjectStorageFullAccess on this bucket so Matproof can introspect its permissions.',
    });
  }
}

async function checkEncryption(
  client: S3Client,
  bucket: BucketSummary,
): Promise<SecurityFinding> {
  try {
    const resp = await client.send(new GetBucketEncryptionCommand({ Bucket: bucket.name }));
    const rules = resp.ServerSideEncryptionConfiguration?.Rules ?? [];
    if (rules.length > 0) {
      return pass({
        checkId: 's3_bucket_encryption',
        title: `Bucket "${bucket.name}" has default encryption`,
        description: `Server-side encryption configured with ${rules.length} rule(s).`,
        resourceType: 'object_storage_bucket',
        resourceId: bucket.name,
        evidence: { algorithm: rules[0]?.ApplyServerSideEncryptionByDefault?.SSEAlgorithm },
      });
    }
  } catch (err) {
    // NoSuchKey / ServerSideEncryptionConfigurationNotFoundError = no encryption set
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes('NotFound') && !msg.includes('NoSuch')) {
      return fail({
        checkId: 's3_bucket_encryption',
        title: `Could not verify encryption on "${bucket.name}"`,
        description: msg,
        severity: 'low',
        resourceType: 'object_storage_bucket',
        resourceId: bucket.name,
        remediation: 'Grant GetEncryptionConfiguration permission on the bucket.',
      });
    }
  }
  return fail({
    checkId: 's3_bucket_encryption',
    title: `Bucket "${bucket.name}" has no default encryption`,
    description: 'No server-side encryption configured.',
    severity: 'high',
    resourceType: 'object_storage_bucket',
    resourceId: bucket.name,
    remediation:
      'Enable server-side encryption: Console → Object Storage → Bucket → Settings → Default encryption: AES256.',
  });
}

async function checkVersioning(
  client: S3Client,
  bucket: BucketSummary,
  tags: Record<string, string>,
): Promise<SecurityFinding | null> {
  if (!isSensitive(tags)) return null;
  try {
    const resp = await client.send(new GetBucketVersioningCommand({ Bucket: bucket.name }));
    if (resp.Status === 'Enabled') {
      return pass({
        checkId: 's3_bucket_versioning',
        title: `Sensitive bucket "${bucket.name}" has versioning enabled`,
        description: 'Object versioning is turned on.',
        resourceType: 'object_storage_bucket',
        resourceId: bucket.name,
      });
    }
    return fail({
      checkId: 's3_bucket_versioning',
      title: `Sensitive bucket "${bucket.name}" lacks versioning`,
      description: `Versioning status: ${resp.Status ?? 'disabled'}.`,
      severity: 'medium',
      resourceType: 'object_storage_bucket',
      resourceId: bucket.name,
      remediation:
        'Enable versioning to protect against accidental deletion or overwrite of production data.',
      evidence: { tags },
    });
  } catch {
    return null;
  }
}

async function checkLifecycle(
  client: S3Client,
  bucket: BucketSummary,
): Promise<SecurityFinding | null> {
  const age = bucket.createdAt
    ? (Date.now() - bucket.createdAt.getTime()) / (1000 * 60 * 60 * 24)
    : 0;
  if (age < LONG_LIVED_AGE_DAYS) return null;
  try {
    const resp = await client.send(
      new GetBucketLifecycleConfigurationCommand({ Bucket: bucket.name }),
    );
    if ((resp.Rules ?? []).length > 0) {
      return pass({
        checkId: 's3_bucket_lifecycle',
        title: `Long-lived bucket "${bucket.name}" has lifecycle rules`,
        description: `${(resp.Rules ?? []).length} rule(s) configured.`,
        resourceType: 'object_storage_bucket',
        resourceId: bucket.name,
      });
    }
  } catch {
    // NoSuchLifecycleConfiguration
  }
  return fail({
    checkId: 's3_bucket_lifecycle',
    title: `Long-lived bucket "${bucket.name}" has no lifecycle policy`,
    description: `Bucket is ${Math.floor(age)} days old with no retention/expiration rules — risks indefinite GDPR-regulated data retention.`,
    severity: 'medium',
    resourceType: 'object_storage_bucket',
    resourceId: bucket.name,
    remediation:
      'Add a lifecycle rule specifying expiration or transition to an archive storage class.',
  });
}

async function checkLogging(
  client: S3Client,
  bucket: BucketSummary,
  tags: Record<string, string>,
): Promise<SecurityFinding | null> {
  if (!isSensitive(tags)) return null;
  try {
    const resp = await client.send(new GetBucketLoggingCommand({ Bucket: bucket.name }));
    if (resp.LoggingEnabled?.TargetBucket) {
      return pass({
        checkId: 's3_bucket_logging',
        title: `Sensitive bucket "${bucket.name}" has access logging`,
        description: `Logs delivered to ${resp.LoggingEnabled.TargetBucket}.`,
        resourceType: 'object_storage_bucket',
        resourceId: bucket.name,
      });
    }
    return fail({
      checkId: 's3_bucket_logging',
      title: `Sensitive bucket "${bucket.name}" has no access logging`,
      description: 'Access log delivery is not configured.',
      severity: 'medium',
      resourceType: 'object_storage_bucket',
      resourceId: bucket.name,
      remediation:
        'Configure access logging to a dedicated logs bucket via the S3-compatible PutBucketLogging API.',
    });
  } catch {
    return null;
  }
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------

export async function scanStorage(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  // Object Storage is regional; list buckets per region since each region has its own endpoint.
  const { accessKeyId, secretKey } = ctx.client.credentials;

  if (!accessKeyId) {
    ctx.logger.warn('No accessKeyId on Scaleway client; skipping storage scan.');
    return findings;
  }

  for (const region of ctx.regions) {
    const s3 = createS3Client(region, accessKeyId, secretKey);
    let buckets: BucketSummary[] = [];
    try {
      const resp = await s3.send(new ListBucketsCommand({}));
      buckets = (resp.Buckets ?? []).map((b) => ({
        name: b.Name ?? '',
        createdAt: b.CreationDate,
        region,
      }));
    } catch (err) {
      ctx.logger.warn(
        `Failed to list buckets in ${region}: ${err instanceof Error ? err.message : String(err)}`,
      );
      continue;
    }
    for (const bucket of buckets) {
      if (!bucket.name) continue;
      const tags = await getBucketTags(s3, bucket.name);
      findings.push(await checkPublicAccess(s3, bucket));
      findings.push(await checkEncryption(s3, bucket));
      const v = await checkVersioning(s3, bucket, tags);
      if (v) findings.push(v);
      const l = await checkLifecycle(s3, bucket);
      if (l) findings.push(l);
      const g = await checkLogging(s3, bucket, tags);
      if (g) findings.push(g);
    }
  }

  return findings;
}
