/**
 * Portal authentication route handler.
 *
 * Wraps better-auth's handler with:
 * - Rate limiting to prevent brute force attacks
 * - Stricter limits for sensitive endpoints (sign-in, sign-up, OTP)
 *
 * SECURITY:
 * - In-memory rate limiting (per-instance, resets on deploy)
 * - Redirect URL validation via better-auth's trustedOrigins config
 */

import { auth } from '@/app/lib/auth';
import { toNextJsHandler } from 'better-auth/next-js';
import { NextRequest, NextResponse } from 'next/server';

// =============================================================================
// Rate Limiting (in-memory, per-instance)
// =============================================================================

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 60; // 60 requests per minute per IP

// Stricter limits for sensitive endpoints
const SENSITIVE_ENDPOINTS = [
  '/api/auth/sign-in',
  '/api/auth/sign-up',
  '/api/auth/magic-link',
  '/api/auth/email-otp',
  '/api/auth/verify-otp',
  '/api/auth/reset-password',
];
const SENSITIVE_RATE_LIMIT_MAX = 10; // 10 requests per minute for sensitive endpoints

const IS_DEVELOPMENT = process.env.NODE_ENV === 'development';

function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }
  return 'unknown';
}

function checkRateLimit(ip: string, pathname: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const key = `${ip}:${pathname}`;

  const isSensitive = SENSITIVE_ENDPOINTS.some((ep) => pathname.startsWith(ep));
  const maxRequests = isSensitive ? SENSITIVE_RATE_LIMIT_MAX : RATE_LIMIT_MAX_REQUESTS;

  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(key, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true };
  }

  if (entry.count >= maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    return { allowed: false, retryAfter };
  }

  entry.count++;
  return { allowed: true };
}

// Clean up old entries periodically (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}, 5 * 60 * 1000);

// =============================================================================
// Rate-limited handler wrapper
// =============================================================================

const { GET: _GET, POST: _POST } = toNextJsHandler(auth.handler);

function withRateLimit(
  handler: (req: NextRequest) => Promise<Response>,
): (req: NextRequest) => Promise<Response> {
  return async (request: NextRequest) => {
    const url = new URL(request.url);
    const clientIP = getClientIP(request);

    const rateLimit = checkRateLimit(clientIP, url.pathname);
    if (!rateLimit.allowed) {
      if (IS_DEVELOPMENT) {
        console.log(`[auth] Rate limit exceeded for ${clientIP} on ${url.pathname}`);
      }
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfter || 60),
          },
        },
      );
    }

    return handler(request);
  };
}

export const GET = withRateLimit(_GET);
export const POST = withRateLimit(_POST);
