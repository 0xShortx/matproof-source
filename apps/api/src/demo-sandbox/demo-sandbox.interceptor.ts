import {
  CallHandler,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { db } from '@matproof/db';
import { from, type Observable, switchMap } from 'rxjs';
import { matchDemoRule } from './demo-guard.rules';
import {
  DEMO_AI_LIMIT_CODE,
  DEMO_AI_MESSAGE_CAP,
  DEMO_BLOCKED_CODE,
  DEMO_BLOCKED_MESSAGE,
} from './demo-sandbox.constants';
import { consumeDemoAiMessage } from './demo-sandbox.redis';

// isDemo never flips for an existing org, so a short cache is safe and keeps
// this off the hot path for normal customers (one lookup per org per minute,
// and only for requests that match a rule at all).
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { isDemo: boolean; at: number }>();

export async function isDemoOrganization(organizationId: string): Promise<boolean> {
  const hit = cache.get(organizationId);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.isDemo;
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { isDemo: true },
  });
  const isDemo = org?.isDemo === true;
  if (cache.size > 5000) cache.clear();
  cache.set(organizationId, { isDemo, at: Date.now() });
  return isDemo;
}

/**
 * Global interceptor (registered in DemoSandboxModule). Interceptors run after
 * guards, so HybridAuthGuard has already resolved `request.organizationId`.
 * Requests without an org context, and orgs that are not sandboxes, pass
 * through untouched.
 */
@Injectable()
export class DemoSandboxInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<{
      method: string;
      originalUrl?: string;
      url: string;
      organizationId?: string;
    }>();
    const organizationId = req.organizationId;
    if (!organizationId) return next.handle();

    const rule = matchDemoRule(req.method, req.originalUrl ?? req.url);
    if (!rule) return next.handle();

    return from(this.enforce(organizationId, rule.kind)).pipe(switchMap(() => next.handle()));
  }

  private async enforce(organizationId: string, kind: 'block' | 'ai'): Promise<void> {
    if (!(await isDemoOrganization(organizationId))) return;
    if (kind === 'block') {
      throw new ForbiddenException({ code: DEMO_BLOCKED_CODE, message: DEMO_BLOCKED_MESSAGE });
    }
    if (!(await consumeDemoAiMessage(organizationId))) {
      throw new HttpException(
        {
          code: DEMO_AI_LIMIT_CODE,
          message: `The demo includes ${DEMO_AI_MESSAGE_CAP} AI messages. Start your own trial to keep going.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
