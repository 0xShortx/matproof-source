import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { db } from '@matproof/db';
import { auth } from '../auth/auth.server';
import { buildSandboxPlan, loadTemplateSnapshot, writeSandboxPlan } from './demo-sandbox.clone';
import {
  DEMO_EMAIL_DOMAIN,
  DEMO_PRIMARY_FRAMEWORK_ID,
  DEMO_TEMPLATE_SLUG,
  DEMO_TTL_MS,
} from './demo-sandbox.constants';
import { checkDemoRateLimit } from './demo-sandbox.redis';
import { captureDemoLead, maskEmail } from './demo-lead';

export interface CreateSandboxInput {
  email: string;
  ip: string;
  userAgent?: string;
  /** User id of the browser's current session, if any (resolved by the app). */
  currentUserId?: string;
  locale?: string;
}

export interface CreateSandboxResult {
  organizationId: string;
  sessionToken: string;
  sessionExpiresAt: string;
  frameworkId: string;
  reused: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeLeadEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  // Never accept our own reserved demo domain as a lead.
  if (email.endsWith(`@${DEMO_EMAIL_DOMAIN}`) || email.endsWith('.invalid')) return null;
  return email;
}

/** "jane.doe@acme.com" → "Jane Doe". Only for the display name of the demo user. */
export function displayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? '';
  const words = local
    .split(/[._+-]+/)
    .filter((w) => /^[a-z]+$/i.test(w))
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.join(' ') || 'Demo User';
}

/**
 * Creates personal demo sandboxes.
 *
 * Security model: the visitor's real email is NEVER attached to a User row
 * here. A new synthetic user (`demo-…@demo.matproof.invalid`) owns the
 * sandbox. Otherwise, typing someone else's address would hand out a session
 * for their real account (or pre-create an account they later sign in to).
 * The real address is kept only as lead data on the sandbox org. "Set this up
 * for your company" signs the demo session out and starts the normal signup,
 * where the visitor proves the address by magic link / OAuth.
 */
@Injectable()
export class DemoSandboxService {
  private readonly logger = new Logger(DemoSandboxService.name);

  async createSandbox(input: CreateSandboxInput): Promise<CreateSandboxResult> {
    const email = normalizeLeadEmail(input.email);
    if (!email) {
      throw new HttpException({ code: 'INVALID_EMAIL', message: 'Enter a valid work email.' }, HttpStatus.BAD_REQUEST);
    }

    // Same browser coming back: hand back its live sandbox, no new copy.
    const existing = input.currentUserId ? await this.findLiveSandbox(input.currentUserId) : null;
    if (existing) {
      const session = await this.createSession(input.currentUserId!, existing.id, input);
      return { ...session, organizationId: existing.id, frameworkId: DEMO_PRIMARY_FRAMEWORK_ID, reused: true };
    }

    if (!(await checkDemoRateLimit(input.ip, email))) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: 'Too many demo workspaces requested. Try again later.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const template = await db.organization.findUnique({
      where: { slug: DEMO_TEMPLATE_SLUG },
      select: { id: true, isDemo: true, demoExpiresAt: true },
    });
    if (!template || !template.isDemo || template.demoExpiresAt !== null) {
      this.logger.error(`[demo-sandbox] template org "${DEMO_TEMPLATE_SLUG}" missing or not a template`);
      throw new ServiceUnavailableException({
        code: 'DEMO_UNAVAILABLE',
        message: 'The live demo is not available right now. Start a free trial instead.',
      });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + DEMO_TTL_MS);

    const user = await db.user.create({
      data: {
        name: displayNameFromEmail(email),
        email: `demo-${randomBytes(9).toString('hex')}@${DEMO_EMAIL_DOMAIN}`,
        emailVerified: true,
        emailNotificationsUnsubscribed: true,
        signupSource: 'demo_sandbox',
        signupProduct: 'compliance',
      },
      select: { id: true },
    });

    let organizationId: string;
    try {
      organizationId = await db.$transaction(
        async (tx: any) => {
          const snapshot = await loadTemplateSnapshot(tx, template.id);
          const plan = buildSandboxPlan(snapshot, { ownerUserId: user.id, leadEmail: email, now, expiresAt });
          await writeSandboxPlan(tx, plan);
          return plan.organizationId;
        },
        { timeout: 60_000, maxWait: 10_000 },
      );
    } catch (err) {
      // Do not leave an orphan demo user behind.
      await db.user.delete({ where: { id: user.id } }).catch(() => undefined);
      this.logger.error(`[demo-sandbox] clone failed: ${err instanceof Error ? err.message : String(err)}`);
      throw new ServiceUnavailableException({
        code: 'DEMO_UNAVAILABLE',
        message: 'Could not create your demo workspace. Please try again.',
      });
    }

    const session = await this.createSession(user.id, organizationId, input);
    this.logger.log(`[demo-sandbox] created ${organizationId} for ${maskEmail(email)}`);
    void captureDemoLead(email, { organizationId, locale: input.locale });

    return { ...session, organizationId, frameworkId: DEMO_PRIMARY_FRAMEWORK_ID, reused: false };
  }

  /** An unexpired sandbox owned by this user, if the user is a demo user. */
  private async findLiveSandbox(userId: string): Promise<{ id: string } | null> {
    const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user?.email.endsWith(`@${DEMO_EMAIL_DOMAIN}`)) return null;
    const member = await db.member.findFirst({
      where: {
        userId,
        role: { contains: 'owner' },
        organization: { isDemo: true, demoExpiresAt: { gt: new Date() } },
      },
      select: { organizationId: true },
      orderBy: { createdAt: 'desc' },
    });
    return member ? { id: member.organizationId } : null;
  }

  /**
   * Create a Better Auth session row through the shared verifier instance
   * (same DB + secret as the app). The app signs the token into the session
   * cookie. This never touches any non-demo user: callers pass only the
   * synthetic demo user they created or verified above.
   */
  private async createSession(
    userId: string,
    organizationId: string,
    input: CreateSandboxInput,
  ): Promise<{ sessionToken: string; sessionExpiresAt: string }> {
    const ctx = await auth.$context;
    const session = await ctx.internalAdapter.createSession(userId, false, {
      activeOrganizationId: organizationId,
      ipAddress: input.ip?.slice(0, 64) ?? '',
      userAgent: input.userAgent?.slice(0, 500) ?? '',
    });
    if (!session) throw new ServiceUnavailableException('Could not create a session');
    return { sessionToken: session.token, sessionExpiresAt: new Date(session.expiresAt).toISOString() };
  }
}
