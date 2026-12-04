import { Logger } from '@nestjs/common';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { DEMO_AI_MESSAGE_CAP, DEMO_TTL_MS, demoAiCounterKey } from './demo-sandbox.constants';

const logger = new Logger('DemoSandboxRedis');

const hasUpstash = !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = hasUpstash
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

// 3 sandboxes per hour per IP, 3 per day per email address.
const perIp = redis
  ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, '1 h'), prefix: 'ratelimit:demo-sandbox:ip' })
  : null;
const perEmail = redis
  ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, '24 h'), prefix: 'ratelimit:demo-sandbox:email' })
  : null;

// In-process fallback so local dev and a Redis outage still have a ceiling.
// Per instance only; Upstash is the real limit in staging/prod.
const memoryHits = new Map<string, number[]>();
function memoryLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (memoryHits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    memoryHits.set(key, hits);
    return false;
  }
  hits.push(now);
  memoryHits.set(key, hits);
  return true;
}

export async function checkDemoRateLimit(ip: string, email: string): Promise<boolean> {
  const ipKey = ip || 'unknown';
  if (!perIp || !perEmail) {
    return (
      memoryLimit(`ip:${ipKey}`, 3, 60 * 60 * 1000) &&
      memoryLimit(`email:${email}`, 3, 24 * 60 * 60 * 1000)
    );
  }
  try {
    const [a, b] = await Promise.all([perIp.limit(ipKey), perEmail.limit(email)]);
    return a.success && b.success;
  } catch (err) {
    logger.warn(`Upstash unavailable, using in-memory demo limit: ${String(err)}`);
    return (
      memoryLimit(`ip:${ipKey}`, 3, 60 * 60 * 1000) &&
      memoryLimit(`email:${email}`, 3, 24 * 60 * 60 * 1000)
    );
  }
}

/**
 * Count one AI message for a sandbox. Returns false once the cap is reached.
 * Fails closed: without Redis the in-memory counter applies.
 */
export async function consumeDemoAiMessage(organizationId: string): Promise<boolean> {
  const key = demoAiCounterKey(organizationId);
  if (!redis) {
    return memoryLimit(key, DEMO_AI_MESSAGE_CAP, DEMO_TTL_MS);
  }
  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, Math.ceil(DEMO_TTL_MS / 1000) + 86400);
    return count <= DEMO_AI_MESSAGE_CAP;
  } catch (err) {
    logger.warn(`Upstash unavailable, using in-memory AI cap: ${String(err)}`);
    return memoryLimit(key, DEMO_AI_MESSAGE_CAP, DEMO_TTL_MS);
  }
}
