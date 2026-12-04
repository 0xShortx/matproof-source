/**
 * Shared helpers for Scaleway scanners.
 *
 * Every scanner receives a `ScanContext` and returns `SecurityFinding[]`.
 * Use the `pass()` / `fail()` helpers to build findings with the right shape
 * for the cloud-security persistence layer (`integrationCheckResult` rows).
 */

import type { Logger } from '@nestjs/common';
import type { SecurityFinding } from '../../cloud-security.service';
import {
  ScalewayClient,
  type ScalewayProject,
  type ScalewayRegion,
} from '@matproof/integration-platform';

export interface ScanContext {
  client: ScalewayClient;
  organizationId: string;
  /** Projects in scope for this scan. Empty = all projects in org. */
  projects: ScalewayProject[];
  /** Regions in scope. */
  regions: ScalewayRegion[];
  logger: Logger;
}

/**
 * A scanner for one domain (IAM, network, RDB, …). Pure async function.
 */
export type Scanner = (ctx: ScanContext) => Promise<SecurityFinding[]>;

export interface PassArgs {
  checkId: string;
  title: string;
  description: string;
  resourceType: string;
  resourceId: string;
  evidence?: Record<string, unknown>;
}

export interface FailArgs {
  checkId: string;
  title: string;
  description: string;
  severity: SecurityFinding['severity'];
  resourceType: string;
  resourceId: string;
  remediation: string;
  evidence?: Record<string, unknown>;
}

/** Build a passing SecurityFinding. */
export function pass(args: PassArgs): SecurityFinding {
  return {
    id: `scaleway-${args.checkId}-${args.resourceId}`,
    title: args.title,
    description: args.description,
    severity: 'info',
    resourceType: args.resourceType,
    resourceId: args.resourceId,
    evidence: {
      checkId: args.checkId,
      ...(args.evidence ?? {}),
    },
    createdAt: new Date().toISOString(),
    passed: true,
  };
}

/** Build a failing SecurityFinding. */
export function fail(args: FailArgs): SecurityFinding {
  return {
    id: `scaleway-${args.checkId}-${args.resourceId}`,
    title: args.title,
    description: args.description,
    severity: args.severity,
    resourceType: args.resourceType,
    resourceId: args.resourceId,
    remediation: args.remediation,
    evidence: {
      checkId: args.checkId,
      ...(args.evidence ?? {}),
    },
    createdAt: new Date().toISOString(),
    passed: false,
  };
}

/**
 * Safely run a scanner and swallow errors — log them and return [] so one
 * broken domain can't sink the whole scan.
 */
export async function runScannerSafely(
  name: string,
  scanner: Scanner,
  ctx: ScanContext,
): Promise<SecurityFinding[]> {
  try {
    return await scanner(ctx);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    ctx.logger.warn(`Scaleway ${name} scanner failed: ${message}`);
    return [];
  }
}
