import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { db } from '@matproof/db';
import { jwtVerify } from 'jose';
import { getJwksResolver } from './jwks-helper';
import { ApiKeyService } from './api-key.service';
import { auth } from './auth.server';
import { IS_PUBLIC_KEY } from './public.decorator';
import { SKIP_ORG_CHECK_KEY } from './skip-org-check.decorator';
import type { BetterAuthConfig } from '../config/better-auth.config';
import { AuthenticatedRequest, SupportedLocale } from './types';

@Injectable()
export class HybridAuthGuard implements CanActivate {
  private readonly betterAuthUrl: string;

  constructor(
    @Inject(ApiKeyService)
    private readonly apiKeyService: ApiKeyService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {
    const betterAuthConfig =
      this.configService.get<BetterAuthConfig>('betterAuth');
    this.betterAuthUrl =
      betterAuthConfig?.url || process.env.BETTER_AUTH_URL || '';

    if (!this.betterAuthUrl) {
      console.warn(
        '[HybridAuthGuard] BETTER_AUTH_URL not configured. JWT authentication will fail.',
      );
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const skipOrgCheck = this.reflector.getAllAndOverride<boolean>(
      SKIP_ORG_CHECK_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    // Try API Key authentication first (for external customers)
    const apiKey = request.headers['x-api-key'] as string;
    if (apiKey) {
      return this.handleApiKeyAuth(request, apiKey);
    }

    // MCP OAuth (v2 Slice 2): opaque per-user bearer tokens for POST /v1/mcp.
    // Only attempted on the MCP route, so JWT/session Bearer auth on every other
    // endpoint is untouched. MCP tokens are opaque (not JWTs) and must be
    // resolved via getMcpSession, not handleJwtAuth.
    const authHeader = request.headers['authorization'] as string;
    if (authHeader?.startsWith('Bearer ') && this.isMcpRoute(request)) {
      return this.tryMcpOAuthAuth(context, request);
    }
    if (authHeader?.startsWith('Bearer ')) {
      // Token may be a JWT (existing flow) or a Better Auth session token
      // (device-agent flow). Try JWT first; if it fails, fall through to
      // session auth so opaque session tokens still resolve.
      try {
        return await this.handleJwtAuth(request, authHeader, skipOrgCheck);
      } catch {
        // Fall through to session auth
      }
    }

    // Try JWT from HttpOnly cookie (primary flow for browser-based requests)
    const jwtCookie = this.extractJwtCookie(request);
    if (jwtCookie) {
      try {
        return await this.handleJwtAuth(
          request,
          `Bearer ${jwtCookie}`,
          skipOrgCheck,
        );
      } catch {
        // Fall through to session auth (e.g., better-auth session cookie)
      }
    }

    // Better Auth session-based fallback: resolves cross-subdomain session
    // cookies and Bearer session tokens issued by apps/app. Powers the
    // device-agent endpoints and any future flow that doesn't use the
    // matproof-jwt cookie.
    return this.handleSessionAuth(request, skipOrgCheck);
  }

  /**
   * Extract JWT from the matproof-jwt HttpOnly cookie
   */
  private extractJwtCookie(request: AuthenticatedRequest): string | null {
    const cookieHeader = request.headers['cookie'] as string;
    if (!cookieHeader) return null;

    const cookies = cookieHeader.split(';').map((c) => c.trim());
    for (const cookie of cookies) {
      if (cookie.startsWith('matproof-jwt=')) {
        return cookie.substring('matproof-jwt='.length);
      }
    }

    return null;
  }

  private async handleApiKeyAuth(
    request: AuthenticatedRequest,
    apiKey: string,
  ): Promise<boolean> {
    const extractedKey = this.apiKeyService.extractApiKey(apiKey);
    if (!extractedKey) {
      throw new UnauthorizedException('Invalid API key format');
    }

    const result = await this.apiKeyService.validateApiKeyFull(extractedKey);
    if (!result) {
      throw new UnauthorizedException('Invalid or expired API key');
    }

    const { organizationId, scopes } = result;

    // Set request context for API key auth
    request.organizationId = organizationId;
    request.authType = 'api-key';
    request.isApiKey = true;
    request.isServiceToken = false;
    request.isPlatformAdmin = false;
    // API keys are organization-scoped and are not tied to a specific user/member.
    request.userRoles = null;
    request.apiKeyScopes = scopes;
    request.locale = await this.getOrgLocale(organizationId);

    return true;
  }

  private async handleJwtAuth(
    request: AuthenticatedRequest,
    authHeader: string,
    skipOrgCheck = false,
  ): Promise<boolean> {
    try {
      // Validate BETTER_AUTH_URL is configured
      if (!this.betterAuthUrl) {
        console.error(
          '[HybridAuthGuard] BETTER_AUTH_URL environment variable is not set',
        );
        throw new UnauthorizedException(
          'Authentication configuration error: BETTER_AUTH_URL not configured',
        );
      }

      // Extract token from "Bearer <token>"
      const token = authHeader.substring(7);

      const jwksUrl = `${this.betterAuthUrl}/api/auth/jwks`;

      // Bypass jose's createRemoteJWKSet (broken on Bun — see jwks-helper.ts).
      // We fetch ourselves and feed via createLocalJWKSet.
      const JWKS = await getJwksResolver(jwksUrl);

      // Verify JWT token with automatic retry on key mismatch
      let payload;
      try {
        payload = (
          await jwtVerify(token, JWKS, {
            issuer: this.betterAuthUrl,
            audience: this.betterAuthUrl,
          })
        ).payload;
      } catch (verifyError: any) {
        // If we get a key mismatch error, retry with a fresh JWKS fetch
        if (
          verifyError.code === 'ERR_JWKS_NO_MATCHING_KEY' ||
          verifyError.message?.includes('no applicable key found') ||
          verifyError.message?.includes('JWKSNoMatchingKey')
        ) {
          console.log(
            '[HybridAuthGuard] Key mismatch detected, fetching fresh JWKS and retrying...',
          );

          // Force-refresh JWKS bypassing the 60s cache
          const freshJWKS = await getJwksResolver(jwksUrl, { force: true });

          // Retry verification with fresh keys
          payload = (
            await jwtVerify(token, freshJWKS, {
              issuer: this.betterAuthUrl,
              audience: this.betterAuthUrl,
            })
          ).payload;

          console.log(
            '[HybridAuthGuard] Successfully verified token with fresh JWKS',
          );
        } else {
          // Re-throw if it's not a key mismatch error
          throw verifyError;
        }
      }

      // Extract user information from JWT payload (user data is directly in payload for Better Auth JWT)
      const userId = payload.id as string;
      const userEmail = payload.email as string;

      if (!userId) {
        throw new UnauthorizedException(
          'Invalid JWT payload: missing user information',
        );
      }

      // JWT authentication normally requires an explicit X-Organization-Id
      // header. Routes decorated with @SkipOrgCheck() (e.g. device-agent
      // auth-code generation) bypass this — they only need the user identity.
      const explicitOrgId = request.headers['x-organization-id'] as string;

      if (!explicitOrgId && !skipOrgCheck) {
        throw new UnauthorizedException(
          'Organization context required: X-Organization-Id header is mandatory for JWT authentication',
        );
      }

      let userRoles: string[] | null = null;
      let member: { id: string; role: string; department: any } | null = null;

      if (explicitOrgId) {
        const hasAccess = await this.verifyUserOrgAccess(userId, explicitOrgId);
        if (!hasAccess) {
          throw new UnauthorizedException(
            `User does not have access to organization: ${explicitOrgId}`,
          );
        }

        member = await db.member.findFirst({
          where: {
            userId,
            organizationId: explicitOrgId,
            deactivated: false,
          },
          select: {
            id: true,
            role: true,
            department: true,
          },
        });

        userRoles = member?.role ? member.role.split(',') : null;
      }

      // Check if user is platform admin
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { isPlatformAdmin: true },
      });

      // Set request context for JWT auth
      request.userId = userId;
      request.userEmail = userEmail;
      request.userRoles = userRoles;
      request.organizationId = explicitOrgId || '';
      request.authType = 'session';
      request.isApiKey = false;
      request.isServiceToken = false;
      request.isPlatformAdmin = user?.isPlatformAdmin ?? false;
      request.memberId = member?.id;
      request.memberDepartment = member?.department;
      request.locale = explicitOrgId
        ? await this.getOrgLocale(explicitOrgId)
        : 'en';

      return true;
    } catch (error) {
      console.error('JWT verification failed:', error);

      // Provide more helpful error messages
      if (error instanceof Error) {
        // Connection errors
        if (
          error.message.includes('ECONNREFUSED') ||
          error.message.includes('fetch failed')
        ) {
          console.error(
            `[HybridAuthGuard] Cannot connect to Better Auth JWKS endpoint at ${this.betterAuthUrl}/api/auth/jwks`,
          );
          console.error(
            '[HybridAuthGuard] Make sure BETTER_AUTH_URL is set correctly and the Better Auth server is running',
          );
          throw new UnauthorizedException(
            `Cannot connect to authentication service. Please check BETTER_AUTH_URL configuration.`,
          );
        }

        // Key mismatch errors should have been handled by retry logic above
        // If we still get one here, it means the retry also failed (token truly invalid)
        if (
          (error as any).code === 'ERR_JWKS_NO_MATCHING_KEY' ||
          error.message.includes('no applicable key found') ||
          error.message.includes('JWKSNoMatchingKey')
        ) {
          console.error(
            '[HybridAuthGuard] Token key not found even after fetching fresh JWKS. Token may be from a different environment or truly invalid.',
          );
          throw new UnauthorizedException(
            'Authentication token is invalid. Please log out and log back in to refresh your session.',
          );
        }
      }

      throw new UnauthorizedException('Invalid or expired JWT token');
    }
  }

  /**
   * Better Auth session-based authentication.
   *
   * Resolves a request via the same Better Auth instance used by apps/app
   * (shared DB + secret + cookie config). Handles:
   *   - Cross-subdomain session cookies sent by browsers on *.matproof.com
   *   - Bearer session tokens sent by the device-agent and any future
   *     non-browser client
   *
   * On success, populates sessionId, sessionDeviceAgent, and impersonatedBy
   * on the request so downstream handlers can act on session-scoped state.
   */
  private async handleSessionAuth(
    request: AuthenticatedRequest,
    skipOrgCheck = false,
  ): Promise<boolean> {
    try {
      const headers = new Headers();
      const authHeader = request.headers['authorization'] as string;
      if (authHeader) headers.set('authorization', authHeader);
      const cookieHeader = request.headers['cookie'] as string;
      if (cookieHeader) headers.set('cookie', cookieHeader);

      if (!authHeader && !cookieHeader) {
        throw new UnauthorizedException(
          'Authentication required: provide an X-API-Key, Bearer token, or session cookie',
        );
      }

      const session = await auth.api.getSession({ headers });

      if (!session?.user?.id) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      const { user, session: sessionData } = session;
      const organizationId = sessionData.activeOrganizationId;

      if (!organizationId && !skipOrgCheck) {
        throw new UnauthorizedException(
          'No active organization. Please select an organization.',
        );
      }

      let userRoles: string[] | null = null;
      if (organizationId && !skipOrgCheck) {
        const member = await db.member.findFirst({
          where: {
            userId: user.id,
            organizationId,
            deactivated: false,
          },
          select: {
            id: true,
            role: true,
            department: true,
          },
        });

        if (!member) {
          throw new UnauthorizedException(
            'User is not a member of the active organization',
          );
        }

        userRoles = member.role ? member.role.split(',') : null;
        request.memberId = member.id;
        request.memberDepartment = member.department;
      }

      // Resolve isPlatformAdmin from User row to keep parity with the JWT path.
      const userRow = await db.user.findUnique({
        where: { id: user.id },
        select: { isPlatformAdmin: true },
      });

      request.userId = user.id;
      request.userEmail = user.email;
      request.userRoles = userRoles;
      request.organizationId = organizationId || '';
      request.authType = 'session';
      request.isApiKey = false;
      request.isServiceToken = false;
      request.isPlatformAdmin = userRow?.isPlatformAdmin ?? false;
      request.sessionId = sessionData.id;
      request.sessionDeviceAgent =
        (sessionData as Record<string, unknown>).deviceAgent === true;

      const rawImpersonatedBy = (sessionData as Record<string, unknown>)
        .impersonatedBy;
      if (typeof rawImpersonatedBy === 'string' && rawImpersonatedBy) {
        request.impersonatedBy = rawImpersonatedBy;
      }

      request.locale = organizationId
        ? await this.getOrgLocale(organizationId)
        : 'en';

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      console.error('[HybridAuthGuard] Session verification failed:', error);
      throw new UnauthorizedException('Invalid or expired session');
    }
  }

  /**
   * Get the organization's preferred locale
   */
  private async getOrgLocale(organizationId: string): Promise<SupportedLocale> {
    try {
      const org = await db.organization.findUnique({
        where: { id: organizationId },
        select: { locale: true },
      });
      const locale = org?.locale;
      const supported: SupportedLocale[] = ['en', 'de', 'fr', 'es', 'nl', 'it'];
      if (locale && supported.includes(locale as SupportedLocale)) {
        return locale as SupportedLocale;
      }
      return 'en';
    } catch {
      return 'en';
    }
  }

  /**
   * Verify that a user has access to a specific organization
   */
  private async verifyUserOrgAccess(
    userId: string,
    organizationId: string,
  ): Promise<boolean> {
    try {
      const member = await db.member.findFirst({
        where: {
          userId,
          organizationId,
          deactivated: false,
        },
        select: {
          id: true,
          role: true,
        },
      });

      // User must be a member of the organization
      return !!member;
    } catch (error: unknown) {
      console.error('Error verifying user organization access:', error);
      return false;
    }
  }

  /**
   * Detect the hosted MCP endpoint (e.g. POST /v1/mcp). MCP OAuth is only
   * attempted here so opaque MCP tokens never reach the JWT verifier on other
   * routes.
   */
  private isMcpRoute(request: AuthenticatedRequest): boolean {
    const req = request as unknown as { originalUrl?: string; url?: string };
    const url = req.originalUrl ?? req.url ?? '';
    return /\/v\d+\/mcp(?:[/?#]|$)/.test(url);
  }

  /**
   * MCP OAuth (v2 Slice 2): resolve an opaque per-user access token via
   * better-auth `getMcpSession`, then bind the caller's organization from their
   * active membership. Exactly one app-access org → auto-bind; none → 403;
   * multiple → 403 (Slice 3 adds the mcpOrgBinding picker). Never trusts any
   * client-supplied org id.
   */
  private async tryMcpOAuthAuth(
    context: ExecutionContext,
    request: AuthenticatedRequest,
  ): Promise<boolean> {
    // Validate the opaque MCP access token against the shared oauthAccessToken
    // table (minted by the app's better-auth mcp() issuer). A non-expired token
    // resolves to the user it was issued for. Direct lookup avoids coupling this
    // API verifier to the oidc plugin's (unnameable) types.
    const bearerToken = (request.headers['authorization'] as string).slice(
      'Bearer '.length,
    );
    const token = bearerToken
      ? await db.oauthAccessToken.findFirst({
          where: {
            accessToken: bearerToken,
            accessTokenExpiresAt: { gt: new Date() },
          },
          select: { userId: true },
        })
      : null;

    if (!token?.userId) {
      // RFC 9728: point mcp-remote at the resource metadata so it starts the
      // OAuth flow. 401 (not 403) — the client is unauthenticated here.
      const res = context.switchToHttp().getResponse<{
        setHeader: (name: string, value: string) => void;
      }>();
      const host = (request.headers['host'] as string) ?? 'api.matproof.com';
      res.setHeader(
        'WWW-Authenticate',
        `Bearer resource_metadata="https://${host}/.well-known/oauth-protected-resource"`,
      );
      throw new UnauthorizedException('MCP OAuth token required');
    }

    const userId = token.userId;
    const memberships = await db.member.findMany({
      where: { userId, deactivated: false, isActive: true },
      select: { id: true, organizationId: true, role: true },
    });
    const accessible = memberships.filter((m) => this.hasAppAccess(m.role));

    if (accessible.length === 0) {
      throw new ForbiddenException(
        'This user has no organization with app access.',
      );
    }
    if (accessible.length > 1) {
      // 403 (not 401) so mcp-remote does not loop the OAuth flow. Slice 3 will
      // resolve the choice via the mcpOrgBinding picker + settings UI.
      throw new ForbiddenException(
        'This user belongs to multiple organizations. Multi-org MCP selection is not yet available.',
      );
    }

    const member = accessible[0];
    request.userId = userId;
    request.memberId = member.id;
    request.organizationId = member.organizationId;
    request.userRoles = member.role ? member.role.split(',') : null;
    request.authType = 'session';
    request.isApiKey = false;
    request.isServiceToken = false;
    request.isPlatformAdmin = false;
    // OAuth users act as themselves within their org; MCP tool-level scope
    // gating reads apiKeyScopes (empty = full in-org access, already gated by
    // the app-access role check above).
    request.apiKeyScopes = undefined;
    request.locale = await this.getOrgLocale(member.organizationId);
    return true;
  }

  /**
   * App-access gate — mirrors the app layout rule (PRIVILEGED_ROLES =
   * owner/admin/auditor). `member.role` is a comma-joined string.
   */
  private hasAppAccess(role: string | null): boolean {
    if (!role) return false;
    const roles = role.split(',');
    return ['owner', 'admin', 'auditor'].some((r) => roles.includes(r));
  }
}
