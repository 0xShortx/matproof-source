/**
 * Internal helper for writing AssetChangeLog entries.
 *
 * BAIT §8.4 + DORA Art. 9(2)(b) — append-only audit trail for Asset +
 * STRIDE + dependency mutations. Called from every saveAsset /
 * deleteAsset / saveStrideAnalysis / saveAssetDependencies code path
 * so auditors can answer "who changed what, when?".
 */
import { db } from '@db/server';

type SerializableValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: SerializableValue }
  | SerializableValue[];

/**
 * Compute the set of top-level keys whose values differ between two
 * snapshots. Dates are compared by ISO string; nested objects/arrays
 * by JSON-stringify equality.
 */
function diffFields(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): string[] {
  if (!before) return Object.keys(after ?? {});
  if (!after) return Object.keys(before);

  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed: string[] = [];
  for (const k of keys) {
    const a = serialize(before[k]);
    const b = serialize(after[k]);
    if (a !== b) changed.push(k);
  }
  return changed;
}

function serialize(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** Make a plain JSON-safe snapshot from a Prisma row (handles Date). */
export function snapshot(
  row: Record<string, unknown> | null | undefined,
): Record<string, SerializableValue> | null {
  if (!row) return null;
  const out: Record<string, SerializableValue> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) out[k] = v.toISOString();
    else if (v === undefined) continue;
    else out[k] = v as SerializableValue;
  }
  return out;
}

export async function logAssetChange(input: {
  assetId: string;
  organizationId: string;
  changedById: string | null;
  changeType:
    | 'created'
    | 'updated'
    | 'deleted'
    | 'stride_updated'
    | 'dependencies_updated'
    | 'imported';
  before: Record<string, SerializableValue> | null;
  after: Record<string, SerializableValue> | null;
}): Promise<void> {
  const changedFields = diffFields(input.before, input.after);
  // No-op if a generic "updated" call produced no actual diff — avoids
  // log spam when forms are saved without real edits.
  if (
    input.changeType === 'updated' &&
    changedFields.length === 0 &&
    input.before &&
    input.after
  ) {
    return;
  }

  await db.assetChangeLog.create({
    data: {
      assetId: input.assetId,
      organizationId: input.organizationId,
      changedById: input.changedById,
      changeType: input.changeType,
      before: input.before ?? undefined,
      after: input.after ?? undefined,
      changedFields,
    },
  });
}

/**
 * Resolve the current actor's Member id from the session.
 * Returns null when the action is system-driven or session doesn't
 * have a member in this org (shouldn't happen via the safe-action
 * client but defensive).
 */
export async function resolveActorMemberId(
  organizationId: string,
  userId: string,
): Promise<string | null> {
  const member = await db.member.findFirst({
    where: { organizationId, userId, deactivated: false },
    select: { id: true },
  });
  return member?.id ?? null;
}
