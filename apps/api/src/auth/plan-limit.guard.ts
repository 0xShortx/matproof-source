import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { db } from '@matproof/db';

export const PLAN_LIMIT_KEY = 'plan_limit_resource';

/**
 * Decorator to specify which resource type to check plan limits for.
 * Use with PlanLimitGuard.
 *
 * @example
 * @UseGuards(PlanLimitGuard)
 * @PlanLimit('framework')
 * @Post()
 * async createFramework() { ... }
 */
export const PlanLimit = (resource: 'framework' | 'member' | 'integration') =>
  SetMetadata(PLAN_LIMIT_KEY, resource);

const PLAN_LIMITS: Record<string, Record<string, number>> = {
  free: { framework: 1, member: 3, integration: 0 },
  starter: { framework: 1, member: 10, integration: 10 },
  professional: { framework: 3, member: 50, integration: 100 },
  enterprise: { framework: Infinity, member: Infinity, integration: Infinity },
};

@Injectable()
export class PlanLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const resource = this.reflector.getAllAndOverride<string | undefined>(
      PLAN_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!resource) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const organizationId =
      request.organizationId ||
      request.body?.organizationId ||
      request.params?.orgId ||
      request.query?.orgId;

    if (!organizationId) {
      return true; // Let other guards handle missing org
    }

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

    if (!org) {
      return true; // Let other guards handle missing org
    }

    const plan = org.plan || 'free';
    const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
    const limit = limits[resource];

    if (limit === undefined || limit === Infinity) {
      return true;
    }

    let currentCount = 0;
    if (resource === 'framework') {
      currentCount = org._count.frameworkInstances;
    } else if (resource === 'member') {
      currentCount = org._count.members;
    } else if (resource === 'integration') {
      currentCount = org._count.integrationConnections;
    }

    if (currentCount >= limit) {
      throw new ForbiddenException(
        `Plan limit reached. Upgrade to add more ${resource}s.`,
      );
    }

    return true;
  }
}
