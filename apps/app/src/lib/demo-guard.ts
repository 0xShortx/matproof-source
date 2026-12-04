import 'server-only';

import { env } from '@/env.mjs';
import { db } from '@db/server';
import { client } from '@matproof/kv';

/**
 * Guards for personal demo sandboxes (Organization.isDemo). The API has its
 * own route-level guard (apps/api/src/demo-sandbox/demo-sandbox.interceptor.ts);
 * this file covers what runs inside the Next app: server actions, the AI chat
 * route, and Better Auth organization hooks.
 */

export const DEMO_BLOCKED_CODE = 'DEMO_BLOCKED';
export const DEMO_BLOCKED_MESSAGE =
  'This is not available in the demo. Connect your real systems in your own trial.';
export const DEMO_AI_MESSAGE_CAP = 20;
const DEMO_TTL_SECONDS = 8 * 24 * 60 * 60;

export class DemoBlockedError extends Error {
  readonly code = DEMO_BLOCKED_CODE;
  constructor(message = DEMO_BLOCKED_MESSAGE) {
    super(message);
    this.name = 'DemoBlockedError';
  }
}

export function isDemoBlockedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if (error instanceof DemoBlockedError) return true;
  return 'code' in error && (error as { code: unknown }).code === DEMO_BLOCKED_CODE;
}

/**
 * Safe-action names (metadata.name) a sandbox may not run: invites and member
 * changes, API keys, real integrations, exports, the trust portal (public),
 * account deletion/closure, and the expensive AI regenerations.
 */
export const DEMO_BLOCKED_ACTIONS: ReadonlySet<string> = new Set([
  // members / invitations
  'invite-member',
  'invite-employee',
  'create-employee',
  'update-member-role',
  'remove-member',
  'remove-employee-role-or-member',
  'revoke-invitation',
  'add-auditor-assignment',
  // API keys
  'createApiKey',
  // organization danger zone
  'delete-organization',
  'request-closure',
  'cancel-closure',
  // real integrations
  'connect-cloud',
  'disconnect-cloud',
  'update-cloud-credentials',
  'validate-aws-credentials',
  'delete-integration-connection',
  'retrieve-integration-session-token',
  'update-integration-settings',
  // exports / downloads of generated reports
  'build-audit-export-xlsx',
  'export-register',
  'export-roi-xlsx',
  'export-ropa-art30',
  // public trust portal
  'trust-portal-switch',
  'custom-domain',
  'check-dns-record',
  'update-allowed-domains',
  // costly AI / research jobs
  'regenerate-full-policies',
  'retrigger-onboarding',
  'research-vendor',
  'trigger-vendor-risk-assessment',
]);

const cache = new Map<string, { isDemo: boolean; at: number }>();

export async function isDemoOrganization(organizationId: string | null | undefined): Promise<boolean> {
  if (!organizationId) return false;
  const hit = cache.get(organizationId);
  if (hit && Date.now() - hit.at < 60_000) return hit.isDemo;
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { isDemo: true },
  });
  const isDemo = org?.isDemo === true;
  if (cache.size > 5000) cache.clear();
  cache.set(organizationId, { isDemo, at: Date.now() });
  return isDemo;
}

/** Throw DemoBlockedError when the org is a demo sandbox. */
export async function assertNotDemoOrganization(organizationId: string | null | undefined): Promise<void> {
  if (await isDemoOrganization(organizationId)) {
    throw new DemoBlockedError();
  }
}

/** Throw when `actionName` is on the deny list and the org is a sandbox. */
export async function assertDemoActionAllowed(
  actionName: string | undefined,
  organizationId: string | null | undefined,
): Promise<void> {
  if (!actionName || !DEMO_BLOCKED_ACTIONS.has(actionName)) return;
  await assertNotDemoOrganization(organizationId);
}

// Same key as apps/api/src/demo-sandbox/demo-sandbox.constants.ts, so the
// chat route and API-side AI routes share one 20-message budget.
function aiCounterKey(organizationId: string): string {
  return `demo-sandbox:ai:${organizationId}`;
}

const memoryAi = new Map<string, number>();

/**
 * Count one AI message for a sandbox. Returns false once the cap is reached.
 * Callers must only call this for demo orgs.
 */
export async function consumeDemoAiMessage(organizationId: string): Promise<boolean> {
  const key = aiCounterKey(organizationId);
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    const next = (memoryAi.get(key) ?? 0) + 1;
    memoryAi.set(key, next);
    return next <= DEMO_AI_MESSAGE_CAP;
  }
  try {
    const count = await client.incr(key);
    if (count === 1) await client.expire(key, DEMO_TTL_SECONDS);
    return count <= DEMO_AI_MESSAGE_CAP;
  } catch {
    const next = (memoryAi.get(key) ?? 0) + 1;
    memoryAi.set(key, next);
    return next <= DEMO_AI_MESSAGE_CAP;
  }
}
