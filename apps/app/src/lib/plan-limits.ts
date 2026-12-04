import { db } from '@db/server';

type PlanResource = 'framework' | 'member' | 'integration';

const PLAN_LIMITS: Record<string, Record<PlanResource, number>> = {
  free: { framework: 1, member: 3, integration: 0 },
  starter: { framework: 1, member: 10, integration: 10 },
  professional: { framework: 3, member: 50, integration: 100 },
  enterprise: { framework: Infinity, member: Infinity, integration: Infinity },
};

/**
 * Expected business-logic error. Surfaced to the client as a serverError
 * via the safe-action handler — must NOT propagate to Sentry.
 */
export class PlanLimitError extends Error {
  readonly name = 'PlanLimitError';
  constructor(
    message: string,
    readonly resource: PlanResource,
    readonly currentCount: number,
    readonly limit: number,
  ) {
    super(message);
  }
}

/**
 * Checks whether the organization has reached its plan limit for the given resource.
 * Throws an error if the limit is reached.
 *
 * @param organizationId - The organization to check
 * @param resource - The resource type ('framework' | 'member' | 'integration')
 * @param additionalCount - How many new resources are being added (default 1)
 */
export async function enforcePlanLimit(
  organizationId: string,
  resource: PlanResource,
  additionalCount = 1,
): Promise<void> {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: {
      plan: true,
      _count: {
        select: {
          frameworkInstances: true,
          members: { where: { deactivated: false } },
          integrationConnections: true,
        },
      },
    },
  });

  if (!org) return;

  const plan = org.plan || 'free';
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
  const limit = limits[resource];

  if (limit === Infinity) return;

  let currentCount = 0;
  if (resource === 'framework') {
    currentCount = org._count.frameworkInstances;
  } else if (resource === 'member') {
    currentCount = org._count.members;
  } else if (resource === 'integration') {
    currentCount = org._count.integrationConnections;
  }

  if (currentCount + additionalCount > limit) {
    throw new PlanLimitError(
      `Plan limit reached. Upgrade to add more ${resource}s. Current: ${currentCount}/${limit}.`,
      resource,
      currentCount,
      limit,
    );
  }
}
