import { Prisma, PolicyStatus } from '@db';

/**
 * Shallow-stable equality check for two ProseMirror `Json[]` content arrays.
 *
 * Both operands come from Postgres `jsonb` columns (via Prisma), which returns
 * keys in a normalized order, so `JSON.stringify` is a reliable structural
 * comparison here. Used to make snapshot-on-publish idempotent: if the policy's
 * current content already matches the latest version snapshot, we do NOT mint a
 * duplicate version.
 */
export function policyContentEquals(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export interface SnapshotPolicyOnPublishParams {
  policyId: string;
  organizationId: string;
  /** Member id to attribute the version to (`publishedBy`). May be null. */
  publishedById: string | null;
  /** Optional changelog message stored on the version. */
  changelog?: string;
  /**
   * Extra fields to write onto the Policy row in the same transaction
   * (e.g. `assigneeId`, `reviewDate`, `approverId`, `signedBy`). The
   * canonical publish fields (`status`, `currentVersion`, `lastPublishedAt`)
   * are always managed by this helper and should NOT be passed here.
   */
  extraPolicyData?: Prisma.PolicyUncheckedUpdateInput;
}

export interface SnapshotPolicyOnPublishResult {
  /** Whether a new PolicyVersion row was created (false = idempotent no-op). */
  created: boolean;
  /** The policy's version number after this call. */
  version: number;
}

/**
 * Snapshot-on-publish helper. MUST be called inside a `db.$transaction(...)`
 * (interactive transaction) — pass the transaction client as `tx`.
 *
 * Behaviour:
 *  1. Re-reads the policy's `content` + `currentVersion` INSIDE the transaction
 *     (so the next version number is race-safe).
 *  2. If a previous version exists and its content is identical to the policy's
 *     current content, it does NOT create a duplicate version (idempotent) — it
 *     still applies the publish transition (`status: published`,
 *     `lastPublishedAt`, plus any `extraPolicyData`). This is what prevents
 *     `publish-all` (or any re-run) from spamming versions.
 *  3. Otherwise it creates a `PolicyVersion` at `currentVersion + 1`, snapshots
 *     the content, and bumps `currentVersion`.
 *
 * All queries are org-scoped via `organizationId`.
 */
export async function snapshotPolicyOnPublish(
  tx: Prisma.TransactionClient,
  {
    policyId,
    organizationId,
    publishedById,
    changelog,
    extraPolicyData,
  }: SnapshotPolicyOnPublishParams,
): Promise<SnapshotPolicyOnPublishResult> {
  const policy = await tx.policy.findFirst({
    where: { id: policyId, organizationId },
    select: { id: true, content: true, currentVersion: true },
  });

  if (!policy) {
    throw new Error(`Policy ${policyId} not found in organization ${organizationId}`);
  }

  const latest = await tx.policyVersion.findFirst({
    where: { policyId },
    orderBy: { version: 'desc' },
    select: { content: true },
  });

  // Idempotency guard: identical content to the latest snapshot → no new version.
  if (latest && policyContentEquals(latest.content, policy.content)) {
    await tx.policy.update({
      where: { id: policyId },
      data: {
        ...extraPolicyData,
        status: PolicyStatus.published,
        lastPublishedAt: new Date(),
      },
    });
    return { created: false, version: policy.currentVersion };
  }

  const nextVersion = policy.currentVersion + 1;

  await tx.policyVersion.create({
    data: {
      policyId,
      version: nextVersion,
      content: policy.content as Prisma.InputJsonValue[],
      changelog: changelog?.trim() ? changelog.trim() : null,
      publishedBy: publishedById,
    },
  });

  await tx.policy.update({
    where: { id: policyId },
    data: {
      ...extraPolicyData,
      status: PolicyStatus.published,
      currentVersion: nextVersion,
      lastPublishedAt: new Date(),
    },
  });

  return { created: true, version: nextVersion };
}
