import { Injectable, Logger } from '@nestjs/common';
import { tasks } from '@trigger.dev/sdk';
import { forgetVectorRoute } from '../vector-store/lib';
import {
  db,
  getModule,
  isEntitlementActive,
  isModuleKey,
  MODULES,
  setEntitlement,
  type EntitlementSourceValue,
  type ModuleDef,
  type ModuleKey,
} from '@matproof/db';
import { sendInviteMemberEmail } from '@matproof/email/lib/invite-member';
import { buildInviteLink } from '@matproof/email/lib/app-url';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { InviteClientDto } from './dto/invite-client.dto';
import { StripeService } from '../stripe/stripe.service';
import {
  computeSignupFunnel,
  funnelDataSince,
  TRIAL_LEAD_BASIS,
  type SignupFunnel,
} from './signup-funnel';

type CustomerPlan = 'starter' | 'professional' | 'enterprise';

@Injectable()
export class AdminCustomersService {
  private readonly logger = new Logger(AdminCustomersService.name);

  constructor(private readonly stripeService: StripeService) {}

  /**
   * Get all organizations with customer details
   */
  async findAll() {
    const organizations = await db.organization.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        logo: true,
        createdAt: true,
        hasAccess: true,
        hasPentestAccess: true,
        plan: true,
        trialEndsAt: true,
        onboardingCompleted: true,
        monthlyPriceCents: true,
        billingEmail: true,
        contractStart: true,
        contractEnd: true,
        adminNotes: true,
        billing: {
          select: {
            cardCollected: true,
            stripeCustomerId: true,
            stripeSubscriptionId: true,
          },
        },
        pentestSubscription: {
          select: {
            status: true,
            currentPeriodEnd: true,
          },
        },
        members: {
          select: {
            user: {
              select: {
                email: true,
                signupSource: true,
                signupProduct: true,
                createdAt: true,
              },
            },
          },
          orderBy: { id: 'asc' },
          take: 1,
        },
        _count: {
          select: {
            members: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return organizations.map((org) => {
      const founder = (org as any).members?.[0]?.user ?? null;
      return {
        id: org.id,
        name: org.name,
        slug: org.slug,
        logo: org.logo,
        createdAt: org.createdAt,
        hasAccess: org.hasAccess,
        plan: (org as any).plan || 'starter',
        trialEndsAt: org.trialEndsAt,
        onboardingCompleted: org.onboardingCompleted,
        monthlyPriceCents: (org as any).monthlyPriceCents || null,
        billingEmail: (org as any).billingEmail || null,
        contractStart: (org as any).contractStart || null,
        contractEnd: (org as any).contractEnd || null,
        adminNotes: (org as any).adminNotes || null,
        memberCount: (org as any)._count?.members || 0,
        cardCollected: (org as any).billing?.cardCollected || false,
        stripeCustomerId: (org as any).billing?.stripeCustomerId || null,
        stripeSubscriptionId: (org as any).billing?.stripeSubscriptionId || null,
        products: {
          compliance: org.hasAccess,
          pentest: (org as any).hasPentestAccess ?? false,
          pentestStatus: (org as any).pentestSubscription?.status ?? null,
          pentestPeriodEnd: (org as any).pentestSubscription?.currentPeriodEnd ?? null,
        },
        founder: founder
          ? {
              email: founder.email,
              signupSource: founder.signupSource ?? null,
              signupProduct: founder.signupProduct ?? null,
            }
          : null,
      };
    });
  }

  /**
   * Get aggregated stats for all customers
   */
  async getStats() {
    const [totalCount, activeCount, pentestCount, allOrgs] = await Promise.all([
      db.organization.count(),
      db.organization.count({ where: { hasAccess: true } }),
      db.organization.count({ where: { hasPentestAccess: true } }),
      db.organization.findMany({
        select: {
          plan: true,
          monthlyPriceCents: true,
          hasAccess: true,
        },
      }),
    ]);

    const planBreakdown: Record<CustomerPlan, number> = {
      starter: 0,
      professional: 0,
      enterprise: 0,
    };

    let mrrCents = 0;

    for (const org of allOrgs) {
      const plan = ((org as any).plan || 'starter') as CustomerPlan;
      planBreakdown[plan] = (planBreakdown[plan] || 0) + 1;

      if (org.hasAccess && (org as any).monthlyPriceCents) {
        mrrCents += (org as any).monthlyPriceCents;
      }
    }

    return {
      total: totalCount,
      active: activeCount,
      inactive: totalCount - activeCount,
      mrrCents,
      planBreakdown,
      productBreakdown: {
        compliance: activeCount,
        pentest: pentestCount,
      },
    };
  }

  /**
   * Update customer details
   */
  async updateById(id: string, data: UpdateCustomerDto) {
    const updateData: Record<string, unknown> = {};

    if (data.plan !== undefined) {
      updateData.plan = data.plan;
    }
    if (data.monthlyPriceCents !== undefined) {
      updateData.monthlyPriceCents = data.monthlyPriceCents;
    }
    if (data.billingEmail !== undefined) {
      updateData.billingEmail = data.billingEmail;
    }
    if (data.contractStart !== undefined) {
      updateData.contractStart = data.contractStart ? new Date(data.contractStart) : null;
    }
    if (data.contractEnd !== undefined) {
      updateData.contractEnd = data.contractEnd ? new Date(data.contractEnd) : null;
    }
    if (data.adminNotes !== undefined) {
      updateData.adminNotes = data.adminNotes;
    }
    if (data.trialEndsAt !== undefined) {
      updateData.trialEndsAt = data.trialEndsAt ? new Date(data.trialEndsAt) : null;
    }

    const organization = await db.organization.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        slug: true,
        logo: true,
        createdAt: true,
        hasAccess: true,
        plan: true,
        monthlyPriceCents: true,
        billingEmail: true,
        contractStart: true,
        contractEnd: true,
        adminNotes: true,
        trialEndsAt: true,
        _count: {
          select: {
            members: true,
          },
        },
      },
    });

    this.logger.log(`Updated customer ${id}: ${JSON.stringify(updateData)}`);

    // Changing trialEndsAt in the database alone is not enough for a customer
    // who already has a Stripe subscription: Stripe still invoices on its own
    // trial_end. Push the same date over so the admin never has to touch two
    // systems (see PR #329 for the drift this used to cause).
    const stripeTrialSync =
      data.trialEndsAt !== undefined
        ? await this.syncTrialEndToStripe(id, updateData.trialEndsAt as Date | null)
        : null;

    return {
      stripeTrialSync,
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      logo: organization.logo,
      createdAt: organization.createdAt,
      hasAccess: organization.hasAccess,
      plan: (organization as any).plan || 'starter',
      monthlyPriceCents: (organization as any).monthlyPriceCents || null,
      billingEmail: (organization as any).billingEmail || null,
      contractStart: (organization as any).contractStart || null,
      contractEnd: (organization as any).contractEnd || null,
      adminNotes: (organization as any).adminNotes || null,
      trialEndsAt: (organization as any).trialEndsAt || null,
      memberCount: (organization as any)._count?.members || 0,
    };
  }

  /**
   * Mirror an admin trial change onto the org's Stripe subscription.
   *
   * Only a subscription that is still `trialing` can have its trial_end moved;
   * Stripe rejects the field once the trial has converted, and it requires the
   * new date to be at least 48 hours out. Every outcome is reported back to the
   * admin UI rather than thrown, because the database write already succeeded
   * and silently swallowing this is what produced the drift in the first place.
   */
  private async syncTrialEndToStripe(
    organizationId: string,
    trialEnd: Date | null,
  ): Promise<{ ok: boolean; message: string }> {
    if (!this.stripeService.isConfigured()) {
      return { ok: false, message: 'Stripe is not configured on this server.' };
    }

    const billing = await db.organizationBilling.findUnique({
      where: { organizationId },
      select: { stripeSubscriptionId: true },
    });

    if (!billing?.stripeSubscriptionId) {
      return { ok: true, message: 'No Stripe subscription. Database only.' };
    }

    // Clearing the date must never bill anyone. Stripe's only way to remove a
    // trial is trial_end='now', which ends it immediately and invoices, so a
    // cleared field is deliberately a database-only change.
    if (!trialEnd) {
      return {
        ok: true,
        message: 'Trial cleared in the database. The Stripe subscription was left unchanged.',
      };
    }

    try {
      const stripe = this.stripeService.getClient();
      const subscription = await stripe.subscriptions.retrieve(billing.stripeSubscriptionId);

      if (subscription.status !== 'trialing') {
        return {
          ok: false,
          message: `Stripe subscription is '${subscription.status}', not 'trialing'. Its trial_end cannot be moved. Change the subscription in Stripe if the customer should not be invoiced.`,
        };
      }

      await stripe.subscriptions.update(billing.stripeSubscriptionId, {
        trial_end: Math.floor(trialEnd.getTime() / 1000),
        proration_behavior: 'none',
      });

      this.logger.log(
        `Synced trial_end to Stripe for org ${organizationId}: ${trialEnd.toISOString()}`,
      );
      return { ok: true, message: `Stripe trial_end moved to ${trialEnd.toISOString()}.` };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to sync trial_end to Stripe for org ${organizationId}: ${message}`);
      return { ok: false, message: `Stripe rejected the change: ${message}` };
    }
  }

  /**
   * Toggle customer access
   */
  async toggleAccess(id: string, hasAccess: boolean) {
    const organization = await db.organization.update({
      where: { id },
      data: { hasAccess },
      select: {
        id: true,
        name: true,
        hasAccess: true,
      },
    });

    this.logger.log(`Toggled access for customer ${id}: hasAccess=${hasAccess}`);

    return organization;
  }

  /**
   * Per-module entitlement state for the admin Modules panel. For legacy
   * modules the boolean is authoritative; for table-only modules the
   * Entitlement row is. `managedByStripe` tells the UI to lock the toggle so an
   * admin can't accidentally revoke a paying customer.
   */
  // ─── Sentinel budget (the run limiter + usage monitor) ──
  // The org id IS the Sentinel tenant id. Read/set the monthly USD cap that
  // hard-blocks runs (scenario + pentest) when exhausted.
  private get sentinelBase(): string {
    return process.env.SENTINEL_API_BASE_URL ?? 'http://188.245.173.107:8080';
  }

  async getCustomerBudget(organizationId: string): Promise<{
    capUsd: number; spentUsd: number; remainingUsd: number; scansThisMonth: number; currentMonth: string;
  }> {
    const secret = process.env.SENTINEL_SHARED_SECRET;
    if (!secret) throw new Error('SENTINEL_SHARED_SECRET not configured');
    const res = await fetch(
      `${this.sentinelBase}/v1/admin/budget/${encodeURIComponent(organizationId)}`,
      { headers: { Authorization: `Bearer ${secret}` } },
    );
    if (!res.ok) {
      throw new Error(`Sentinel budget read failed: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
    }
    return res.json() as Promise<{
      capUsd: number; spentUsd: number; remainingUsd: number; scansThisMonth: number; currentMonth: string;
    }>;
  }

  async setCustomerBudget(organizationId: string, capUsd: number) {
    const secret = process.env.SENTINEL_SHARED_SECRET;
    if (!secret) throw new Error('SENTINEL_SHARED_SECRET not configured');
    const res = await fetch(`${this.sentinelBase}/v1/admin/budget`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ tenantId: organizationId, capUsd }),
    });
    if (!res.ok) {
      throw new Error(`Sentinel budget set failed: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
    }
    this.logger.log(`Set Sentinel budget cap for ${organizationId} → $${capUsd}`);
    return res.json();
  }

  async getCustomerModules(organizationId: string) {
    const [org, entitlements, pentestSub] = await Promise.all([
      db.organization.findUnique({
        where: { id: organizationId },
        select: {
          plan: true,
          hasAccess: true,
          hasPentestAccess: true,
          hasCloudSecurityAccess: true,
        },
      }),
      db.entitlement.findMany({ where: { organizationId } }),
      db.pentestSubscription.findUnique({
        where: { organizationId },
        select: { id: true },
      }),
    ]);
    if (!org) return [];

    type EntRow = (typeof entitlements)[number];
    const entByKey = new Map<string, EntRow>(
      entitlements.map((e) => [e.moduleKey, e]),
    );

    return (MODULES as readonly ModuleDef[]).map((mod) => {
      const ent = entByKey.get(mod.key);
      const legacyFlag = mod.legacyFlag as keyof typeof org | undefined;

      const enabled = legacyFlag
        ? Boolean(org[legacyFlag])
        : isEntitlementActive(ent);

      // Source: explicit row wins; otherwise derive for legacy modules.
      let source: EntitlementSourceValue = ent?.source ?? 'manual';
      if (!ent) {
        if (mod.key === 'compliance' && org.plan !== 'free') source = 'stripe';
        if (mod.key === 'pentest' && pentestSub) source = 'stripe';
      }

      return {
        key: mod.key,
        label: mod.label,
        status: mod.status,
        enabled,
        source,
        managedByStripe: source === 'stripe',
        expiresAt: ent?.expiresAt ?? null,
        note: ent?.note ?? null,
      };
    });
  }

  /**
   * Grant/revoke a module for a customer (admin). Writes the entitlement (which
   * syncs the legacy boolean) and an audit-log entry attributed to the admin.
   */
  async setCustomerModule(
    organizationId: string,
    moduleKey: string,
    input: {
      enabled: boolean;
      source?: EntitlementSourceValue;
      expiresAt?: string | null;
      note?: string | null;
    },
    actorUserId: string,
  ) {
    if (!isModuleKey(moduleKey)) {
      throw new Error(`Unknown module: ${moduleKey}`);
    }
    const key = moduleKey as ModuleKey;
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    const source: EntitlementSourceValue =
      input.source ?? (expiresAt ? 'trial' : 'manual');

    await setEntitlement(db, organizationId, key, {
      enabled: input.enabled,
      source,
      note: input.note ?? null,
      expiresAt,
      grantedById: actorUserId,
    });

    // Confidential AI Mode moves the org's embeddings between indexes (enclave
    // qwen3 @2560 vs mistral-embed @1024). Purge the index it left and
    // re-embed into the one it now uses, in the background.
    if (key === 'confidential-inference') {
      forgetVectorRoute(organizationId);
      await tasks
        .trigger('backfill-org-embeddings', {
          onlyOrgId: organizationId,
          purgeFromIndex: input.enabled ? 'eu' : 'confidential',
        })
        .catch((err) =>
          this.logger.warn(`Embedding backfill trigger failed for ${organizationId}`, err),
        );
    }

    await db.auditLog.create({
      data: {
        organizationId,
        userId: actorUserId,
        entityId: key,
        description: `${input.enabled ? 'granted' : 'revoked'} module "${getModule(key)?.label ?? key}"`,
        data: {
          action: input.enabled ? 'module_granted' : 'module_revoked',
          moduleKey: key,
          source,
          expiresAt: expiresAt?.toISOString() ?? null,
          note: input.note ?? null,
        },
      },
    });

    this.logger.log(
      `Admin ${actorUserId} set module ${key}=${input.enabled} (${source}) for org ${organizationId}`,
    );

    return this.getCustomerModules(organizationId);
  }

  /**
   * Create a new client organization and send an invite email
   */
  async inviteClient(dto: InviteClientDto, inviterUserId: string) {
    // Create organization
    // A trial has to expire, or "try it" quietly means "free forever": this path
    // set no trialEndsAt, so an invited prospect got open-ended access with no
    // countdown and nothing to prompt payment. Omitting trialDays still creates a
    // customer with no expiry, which is the right default for a signed contract.
    const trialEndsAt = dto.trialDays
      ? new Date(Date.now() + dto.trialDays * 24 * 60 * 60 * 1000)
      : null;

    const organization = await db.organization.create({
      data: {
        name: dto.companyName,
        hasAccess: true,
        plan: dto.plan || 'starter',
        monthlyPriceCents: dto.monthlyPriceCents ?? null,
        billingEmail: dto.billingEmail || dto.email,
        adminNotes: dto.adminNotes ?? null,
        contractStart: new Date(),
        trialEndsAt,
      },
    });

    this.logger.log(
      `Created organization "${organization.name}" (${organization.id}) for client invite` +
        (trialEndsAt ? ` — trial ends ${trialEndsAt.toISOString().slice(0, 10)}` : ' — no trial expiry'),
    );

    // Create invitation
    const invitation = await db.invitation.create({
      data: {
        organizationId: organization.id,
        email: dto.email.toLowerCase(),
        role: 'owner',
        status: 'pending',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        inviterId: inviterUserId,
      },
    });

    const inviteLink = buildInviteLink(invitation.id);

    // Send invitation email
    await sendInviteMemberEmail({
      inviteeEmail: dto.email.toLowerCase(),
      inviteLink,
      organizationName: organization.name,
    });

    this.logger.log(
      `Sent invite email to ${dto.email} for organization "${organization.name}"`,
    );

    return { organization, invitation };
  }

  /**
   * Self-serve signup funnel from existing rows only (see signup-funnel.ts).
   * Loads everyone first seen since the earlier of launch and 30 days ago.
   */
  async getSignupFunnel(): Promise<SignupFunnel> {
    const now = new Date();
    const since = funnelDataSince(now);
    // A connection counts once credentials were completed, even if it later broke.
    const connectedStatuses = ['active', 'error', 'paused'] as const;

    const [leads, users] = await Promise.all([
      db.lead.findMany({
        where: {
          createdAt: { gte: since },
          metadata: { path: ['basis'], equals: TRIAL_LEAD_BASIS },
        },
        select: { email: true, createdAt: true },
      }),
      db.user.findMany({
        where: { createdAt: { gte: since } },
        select: {
          email: true,
          createdAt: true,
          members: {
            select: {
              organization: {
                select: {
                  id: true,
                  name: true,
                  isDemo: true,
                  checkoutStartedAt: true,
                  // stripeSubscriptionId is the compliance subscription (pentest has its own table).
                  billing: { select: { stripeSubscriptionId: true } },
                  integrationConnections: {
                    where: { status: { in: [...connectedStatuses] } },
                    select: { id: true },
                    take: 1,
                  },
                  integrations: { select: { id: true }, take: 1 },
                },
              },
            },
          },
        },
      }),
    ]);

    return computeSignupFunnel(
      leads,
      users.map((u) => ({
        email: u.email,
        createdAt: u.createdAt,
        orgs: u.members.map(({ organization: o }) => ({
          id: o.id,
          name: o.name,
          isDemo: o.isDemo,
          checkoutStartedAt: o.checkoutStartedAt,
          cardAdded: Boolean(o.billing?.stripeSubscriptionId),
          integrationConnected: o.integrationConnections.length > 0 || o.integrations.length > 0,
        })),
      })),
      now,
    );
  }
}
