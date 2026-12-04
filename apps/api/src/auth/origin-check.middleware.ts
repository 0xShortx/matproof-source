import type { Request, Response, NextFunction } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Paths exempt from Origin validation (webhooks, public endpoints).
 * These are called by external services that don't send browser Origin headers.
 */
const EXEMPT_PATH_PREFIXES = [
  '/api/auth',     // better-auth handles its own CSRF
  '/v1/health',    // health check
  '/api/docs',     // swagger
];

/**
 * Build the list of trusted origins from environment variables.
 */
function getTrustedOrigins(): string[] {
  const productionOrigins = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_PORTAL_URL,
    'https://matproof.com',
    'https://www.matproof.com',
    'https://app.matproof.com',
    'https://portal.matproof.com',
    'https://editor.matproof.com',
    // Staging origins. Mirrors the CORS allowlist in main.ts.
    'https://staging-app.matproof.com',
    'https://staging-portal.matproof.com',
    'https://staging-editor.matproof.com',
  ].filter(Boolean) as string[];

  return process.env.NODE_ENV === 'development'
    ? ['http://localhost:3000', 'http://localhost:3002', ...productionOrigins]
    : productionOrigins;
}

/**
 * Express middleware that validates the Origin header on state-changing requests.
 *
 * This is defense-in-depth against CSRF attacks that bypass CORS:
 * - HTML form submissions (Content-Type: application/x-www-form-urlencoded)
 *   don't trigger CORS preflight, so CORS alone doesn't block them.
 * - This middleware rejects any state-changing request whose Origin header
 *   doesn't match a trusted origin.
 *
 * API keys and service tokens (which don't come from browsers) typically
 * don't send an Origin header, so requests without an Origin are allowed
 * -- they'll be authenticated by HybridAuthGuard instead.
 */
export function originCheckMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // Allow safe (read-only) methods
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Allow exempt paths (webhooks, auth, etc.)
  const isExempt = EXEMPT_PATH_PREFIXES.some((prefix) =>
    req.path.startsWith(prefix),
  );
  if (isExempt) {
    return next();
  }

  const origin = req.headers['origin'] as string | undefined;

  // No Origin header = not a browser request (API key, service token, curl, etc.)
  // These are authenticated via HybridAuthGuard, not cookies, so no CSRF risk.
  if (!origin) {
    return next();
  }

  // Validate Origin against trusted origins
  const trustedOrigins = getTrustedOrigins();
  if (trustedOrigins.includes(origin)) {
    return next();
  }

  res.status(403).json({
    statusCode: 403,
    message: 'Forbidden',
  });
}
