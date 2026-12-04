// Entitlement resolver — the ONE chokepoint for granting/revoking module
// access, and the universal read check.
//
// Functions take the Prisma `db` client as their first arg because apps/app and
// apps/api each instantiate their own client; both pass their own.
//
// setEntitlement is the single writer: it upserts the Entitlement row (source
// of truth) AND syncs the legacy boolean projection so the ~46 not-yet-migrated
// `org.hasX` read sites keep working. Audit logging is done at the call site
// (apps/api has the tamper-evident hash-chain helper + actor context), not here.

import type { PrismaClient } from '@prisma/client';

import { getModule, type ModuleKey } from './modules';

// Accept the full client or a transaction client.
export type Db = Pick<PrismaClient, 'entitlement' | 'organization' | '$transaction'>;

export type EntitlementSourceValue = 'manual' | 'stripe' | 'trial';

export interface SetEntitlementInput {
  enabled: boolean;
  source?: EntitlementSourceValue;
  note?: string | null;
  expiresAt?: Date | null;
  /** Granting platform-admin User id (display pointer). */
  grantedById?: string | null;
}

/**
 * Grant or revoke a module for an org. Upserts the Entitlement row and, for
 * modules that still carry a legacy boolean, syncs that column in the same
 * atomic batch. Idempotent.
 */
export async function setEntitlement(
  db: Db,
  organizationId: string,
  moduleKey: ModuleKey,
  input: SetEntitlementInput,
): Promise<void> {
  const source = input.source ?? 'manual';
  const data = {
    enabled: input.enabled,
    source,
    note: input.note ?? null,
    expiresAt: input.expiresAt ?? null,
    grantedById: input.grantedById ?? null,
  };

  const ops: unknown[] = [
    db.entitlement.upsert({
      where: { organizationId_moduleKey: { organizationId, moduleKey } },
      create: { organizationId, moduleKey, ...data },
      update: data,
    }),
  ];

  // Projection: keep the legacy boolean in sync until its read sites migrate.
  const mod = getModule(moduleKey);
  if (mod?.legacyFlag) {
    ops.push(
      db.organization.update({
        where: { id: organizationId },
        data: { [mod.legacyFlag]: input.enabled },
      }),
    );
  }

  // Array-form transaction: one atomic batch, no long-held connection.
  await db.$transaction(ops as never);
}

/**
 * Whether an org currently has a module — the universal read check.
 *
 * Source-of-truth during the migration:
 *  - **legacy modules** (still carry a `legacyFlag`, e.g. compliance/pentest):
 *    the boolean is authoritative. Existing writers (incl. the Stripe billing
 *    webhook) keep setting it; the Entitlement row is a best-effort mirror.
 *    This is why we DON'T have to reroute the billing webhook to migrate.
 *  - **table-only modules** (no `legacyFlag`, e.g. cloud-posture after P3 and
 *    every future module): the Entitlement row is authoritative (enabled +
 *    trial expiry).
 *
 * A module "graduates" boolean→table by rerouting its writers to
 * setEntitlement(), then dropping its `legacyFlag` from the catalog.
 */
export async function hasModule(
  db: Db,
  organizationId: string,
  moduleKey: ModuleKey,
): Promise<boolean> {
  const mod = getModule(moduleKey);
  if (mod?.legacyFlag) {
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { [mod.legacyFlag]: true },
    });
    return Boolean(org?.[mod.legacyFlag as keyof typeof org]);
  }
  const ent = await db.entitlement.findUnique({
    where: { organizationId_moduleKey: { organizationId, moduleKey } },
  });
  return isEntitlementActive(ent);
}

/** Convenience: pure check against an already-loaded Entitlement row. */
export function isEntitlementActive(
  ent: { enabled: boolean; expiresAt: Date | null } | null | undefined,
): boolean {
  if (!ent || !ent.enabled) return false;
  if (ent.expiresAt && ent.expiresAt.getTime() <= Date.now()) return false;
  return true;
}
