import { db } from '@matproof/db';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { deleteBrowserbaseContext } from './browserbase-context-api';
import {
  defaultProfileDisplayName,
  normalizeHostnameFromUrl,
  normalizeLoginIdentity,
} from './browserbase-url';

export type BrowserAuthProfileStatus =
  | 'unverified'
  | 'verified'
  | 'needs_reauth'
  | 'blocked';

export interface UpsertProfileInput {
  organizationId: string;
  /** Any URL on the vendor; the hostname is derived from it. */
  url: string;
  contextId: string;
  loginIdentity?: string | null;
  displayName?: string | null;
  identifierLabel?: string | null;
}

export interface RecordSignInOutcomeInput {
  organizationId: string;
  profileId: string;
  /** Stable machine code, e.g. 'logged_in' | 'needs_2fa' | 'invalid_credentials'. */
  outcome: string;
  detail?: string | null;
  status?: BrowserAuthProfileStatus;
  authCheckUrl?: string | null;
  blockedReason?: string | null;
}

/**
 * Owns the lifecycle of a vendor connection: the signed-in browser session we
 * reuse to capture evidence behind a login.
 *
 * Phase 1 is session-only. This service never sees a password or a TOTP seed —
 * the signed-in state lives entirely in the Browserbase context's cookie jar,
 * and `contextId` is the only handle to it. Anything that would take custody of
 * credentials belongs in a later phase and an explicit product decision.
 *
 * Every method takes `organizationId` and scopes on it. That is not defensive
 * habit: a connection is a customer's live authenticated session at a third
 * party, so a cross-tenant read here would be about as bad as this codebase
 * gets.
 */
@Injectable()
export class BrowserAuthProfileService {
  private readonly logger = new Logger(BrowserAuthProfileService.name);

  /**
   * Creates the connection for (org, hostname, identity), or updates it if the
   * customer is reconnecting an account they already had.
   *
   * Reconnect must be an update rather than a new row: the unique constraint
   * would reject the insert, and more importantly any automation already bound
   * to that profile has to keep working against the refreshed session instead
   * of silently pointing at a dead context.
   */
  async upsertProfile(input: UpsertProfileInput) {
    const hostname = this.hostnameOrThrow(input.url);
    const loginIdentity = normalizeLoginIdentity(input.loginIdentity);
    const displayName =
      input.displayName?.trim() || defaultProfileDisplayName(hostname);

    // A reconnect replaces the cookie jar. The superseded context has to be
    // revoked or every reconnect leaks a live authenticated session at the
    // vendor — invisible, and it accumulates.
    const previous = await db.browserAuthProfile.findUnique({
      where: {
        organizationId_hostname_loginIdentity: {
          organizationId: input.organizationId,
          hostname,
          loginIdentity,
        },
      },
      select: { contextId: true },
    });

    const result = await db.browserAuthProfile.upsert({
      where: {
        organizationId_hostname_loginIdentity: {
          organizationId: input.organizationId,
          hostname,
          loginIdentity,
        },
      },
      create: {
        organizationId: input.organizationId,
        hostname,
        loginIdentity,
        displayName,
        identifierLabel: input.identifierLabel ?? null,
        contextId: input.contextId,
        status: 'unverified',
      },
      update: {
        // A reconnect points at the newly authenticated context and clears the
        // previous block — the customer has just demonstrated they can sign in.
        contextId: input.contextId,
        displayName,
        ...(input.identifierLabel
          ? { identifierLabel: input.identifierLabel }
          : {}),
        status: 'unverified',
        blockedReason: null,
      },
    });

    // Bound now, so it is no longer pending and the sweep must not reclaim it.
    // Delete rather than flag: absence is the state, and a stale flag is one more
    // thing that can be wrong.
    await db.pendingBrowserContext
      .deleteMany({ where: { contextId: input.contextId } })
      .catch(() => undefined);

    if (previous?.contextId && previous.contextId !== input.contextId) {
      await this.revokeContextIfUnshared(
        input.organizationId,
        previous.contextId,
      );
    }

    return result;
  }

  async listProfiles(organizationId: string) {
    return await db.browserAuthProfile.findMany({
      where: { organizationId },
      orderBy: [{ hostname: 'asc' }, { loginIdentity: 'asc' }],
    });
  }

  async getProfile(organizationId: string, profileId: string) {
    const profile = await db.browserAuthProfile.findFirst({
      where: { id: profileId, organizationId },
    });
    if (!profile) {
      throw new NotFoundException('Connection not found');
    }
    return profile;
  }

  /**
   * Finds the connection to use for a URL: same org, same hostname, preferring
   * a verified one. Returns null rather than throwing — an automation with no
   * connection is a normal state (unauthenticated capture), not an error.
   */
  async findProfileForUrl(organizationId: string, url: string) {
    const hostname = this.hostnameOrThrow(url);

    return await db.browserAuthProfile.findFirst({
      where: { organizationId, hostname },
      orderBy: [
        // 'verified' sorts before 'unverified' / 'needs_reauth' / 'blocked'
        // only by luck of the alphabet, so order explicitly on recency of a
        // successful verification instead.
        { lastVerifiedAt: { sort: 'desc', nulls: 'last' } },
        { updatedAt: 'desc' },
      ],
    });
  }

  /**
   * Records the result of a connect/sign-in attempt.
   *
   * `lastSignInOutcome` is a diagnostic breadcrumb, deliberately separate from
   * `status`: a support ticket saying "it won't connect" should be answerable
   * from this row alone, without digging through run logs that have aged out.
   */
  async recordSignInOutcome(input: RecordSignInOutcomeInput) {
    await this.getProfile(input.organizationId, input.profileId);

    return db.browserAuthProfile.update({
      where: { id: input.profileId },
      data: {
        lastSignInOutcome: input.outcome,
        lastSignInDetail: input.detail ?? null,
        lastSignInAt: new Date(),
        ...(input.status ? { status: input.status } : {}),
        ...(input.status === 'verified'
          ? { lastVerifiedAt: new Date(), blockedReason: null }
          : {}),
        ...(input.authCheckUrl ? { lastAuthCheckUrl: input.authCheckUrl } : {}),
        ...(input.blockedReason !== undefined
          ? { blockedReason: input.blockedReason }
          : {}),
      },
    });
  }

  async markVerified(
    organizationId: string,
    profileId: string,
    authCheckUrl?: string,
  ) {
    return this.recordSignInOutcome({
      organizationId,
      profileId,
      outcome: 'logged_in',
      status: 'verified',
      authCheckUrl,
    });
  }

  async markNeedsReauth(
    organizationId: string,
    profileId: string,
    detail?: string,
  ) {
    return this.recordSignInOutcome({
      organizationId,
      profileId,
      outcome: 'session_expired',
      detail,
      status: 'needs_reauth',
    });
  }

  /**
   * Deletes a connection. Automations and historical runs survive with
   * `profileId` nulled by the FK's SetNull — losing a customer's automation
   * config, or the evidence a past run produced, because a connection was
   * removed would be worse than leaving an automation that needs a re-bind.
   */
  async deleteProfile(organizationId: string, profileId: string) {
    const profile = await this.getProfile(organizationId, profileId);
    await db.browserAuthProfile.delete({ where: { id: profileId } });

    // Revoke, do not just forget. The cookie jar is the credential, so dropping
    // the row alone left the customer still signed in at that vendor while the
    // UI said "disconnected".
    await this.revokeContextIfUnshared(organizationId, profile.contextId);

    this.logger.log(
      `Deleted browser auth profile ${profileId} for org ${organizationId}`,
    );
    return { success: true };
  }

  /**
   * Deletes a context only when nothing else depends on it.
   *
   * Two guards, both load-bearing:
   *
   *  - The organisation-level context is shared by every vendor connected before
   *    per-connect contexts existed. Deleting it because one profile was removed
   *    would sign the customer out of every other vendor at the same time.
   *  - Another profile may point at the same context for the same reason.
   *
   * A failure to revoke is logged, not thrown: the profile is already gone, and
   * failing the request would tell the customer the disconnect did not happen
   * when in fact the visible half did. The leftover context is a cleanup problem;
   * a confusing error is a support problem.
   */
  private async revokeContextIfUnshared(
    organizationId: string,
    contextId: string | null | undefined,
  ): Promise<void> {
    if (!contextId) return;

    const orgContext = await db.browserbaseContext.findUnique({
      where: { organizationId },
    });
    if (orgContext?.contextId === contextId) {
      this.logger.log(
        `Keeping context ${contextId}: it is the shared organisation context for ${organizationId}`,
      );
      return;
    }

    const stillReferenced = await db.browserAuthProfile.count({
      where: { organizationId, contextId },
    });
    if (stillReferenced > 0) {
      this.logger.log(
        `Keeping context ${contextId}: still used by ${stillReferenced} connection(s)`,
      );
      return;
    }

    try {
      await deleteBrowserbaseContext(contextId);
      this.logger.log(`Revoked Browserbase context ${contextId}`);
    } catch (error) {
      this.logger.error(
        `Failed to revoke Browserbase context ${contextId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private hostnameOrThrow(url: string): string {
    try {
      return normalizeHostnameFromUrl(url);
    } catch {
      throw new BadRequestException(
        `"${url}" is not a valid URL — a connection needs the address of the page you sign in on.`,
      );
    }
  }
}
