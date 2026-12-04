import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Observable } from 'rxjs';

interface AuthenticatedRequest {
  userId?: string;
  userEmail?: string;
  organizationId?: string;
  authType?: string;
  isPlatformAdmin?: boolean;
}

// Attributes every Sentry event raised during this request to the
// caller. HybridAuthGuard populates request.userId / userEmail /
// organizationId on the request object; this interceptor reads those
// fields and forwards them to Sentry's request-scoped isolation scope.
// Without this, errors arrive in Sentry without any way to tell which
// customer hit them.
@Injectable()
export class SentryContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (req.userId) {
      Sentry.setUser({
        id: req.userId,
        email: req.userEmail,
      });
    }

    if (req.organizationId) {
      Sentry.setTag('organizationId', req.organizationId);
    }

    if (req.authType) {
      Sentry.setTag('authType', req.authType);
    }

    if (req.isPlatformAdmin) {
      Sentry.setTag('isPlatformAdmin', 'true');
    }

    return next.handle();
  }
}
