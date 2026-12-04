import { db } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';
import { deleteBrowserbaseContext } from '../../browserbase/browserbase-context-api';

/**
 * Revokes Browserbase contexts left behind by abandoned connect attempts.
 *
 * Connecting a vendor creates a dedicated context, and the customer signs in
 * inside it. If they close the tab after signing in but before saving, the
 * context is never bound to a BrowserAuthProfile — and it holds a live,
 * authenticated session at that vendor. The cookie jar IS the credential (Phase
 * 1 stores no password), so an unbound context is a credential nobody owns and
 * nothing else will ever revoke.
 *
 * Bounded by ownership, not by guesswork: only contexts this system recorded in
 * PendingBrowserContext at creation time are eligible. Browserbase contexts are
 * a flat account-wide namespace shared with other projects and carry no
 * organization, so "delete what looks unused" would risk deleting another
 * project's — or another tenant's — session.
 *
 * Runs every 6 hours, aligned with the other periodic tasks so the Neon
 * compute wakes once per slot instead of every hour. The TTL is deliberately
 * generous: a real sign-in can involve SSO,
 * an MFA code fetched from a phone, and a cookie banner, and browser sessions
 * themselves are capped at 15 minutes. Two hours cannot strand an in-progress
 * connect, and an abandoned credential living at most eight hours (TTL plus
 * one cadence) is still a large improvement on living forever.
 */

/** How long an unbound context may live before it is treated as abandoned. */
const PENDING_CONTEXT_TTL_MS = 2 * 60 * 60 * 1000;

/** Cap per run so one bad batch cannot spend the whole task budget. */
const MAX_PER_RUN = 200;

export const sweepPendingBrowserContexts = schedules.task({
  id: 'sweep-pending-browser-contexts',
  cron: '0 */6 * * *',
  maxDuration: 1000 * 60 * 5,
  run: async (payload) => {
    const cutoff = new Date(
      payload.timestamp.getTime() - PENDING_CONTEXT_TTL_MS,
    );

    const stale = await db.pendingBrowserContext.findMany({
      where: { createdAt: { lt: cutoff } },
      orderBy: { createdAt: 'asc' },
      take: MAX_PER_RUN,
      select: {
        id: true,
        contextId: true,
        organizationId: true,
        createdAt: true,
      },
    });

    if (stale.length === 0) {
      logger.info('No abandoned browser contexts to revoke');
      return { revoked: 0, failed: 0 };
    }

    logger.info('Revoking abandoned browser contexts', {
      count: stale.length,
      olderThan: cutoff.toISOString(),
    });

    // Independent safety check, not redundancy. Binding a context deletes its
    // pending row, but that delete is best-effort — it must never fail a
    // customer's save — so a bound context can still have a row here. Without
    // this the sweep would revoke a working connection's cookie jar two hours
    // after it was created, and the customer would simply find themselves
    // signed out of a vendor for no visible reason.
    const boundContextIds = new Set(
      (
        await db.browserAuthProfile.findMany({
          where: { contextId: { in: stale.map((r) => r.contextId) } },
          select: { contextId: true },
        })
      ).map((p) => p.contextId),
    );

    let revoked = 0;
    let failed = 0;
    let skippedBound = 0;

    for (const row of stale) {
      if (boundContextIds.has(row.contextId)) {
        // Bound after all: drop the stale bookkeeping, keep the credential.
        await db.pendingBrowserContext
          .delete({ where: { id: row.id } })
          .catch(() => undefined);
        skippedBound += 1;
        logger.warn('Pending row survived binding; kept the context', {
          contextId: row.contextId,
          organizationId: row.organizationId,
        });
        continue;
      }

      try {
        await deleteBrowserbaseContext(row.contextId);
        // Only drop the row once the context is actually gone. If deletion
        // failed we keep the row so the next run retries — losing it would
        // strand the credential permanently, which is the whole failure this
        // task exists to prevent.
        await db.pendingBrowserContext.delete({ where: { id: row.id } });
        revoked += 1;
      } catch (error) {
        failed += 1;
        logger.error('Failed to revoke abandoned browser context', {
          contextId: row.contextId,
          organizationId: row.organizationId,
          createdAt: row.createdAt.toISOString(),
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    // A run that could not revoke anything is reported as a failure: silent
    // partial success here means credentials quietly outliving their TTL.
    if (revoked === 0 && failed > 0) {
      throw new Error(
        `Could not revoke any of ${failed} abandoned browser contexts`,
      );
    }

    logger.info('Abandoned browser context sweep complete', {
      revoked,
      failed,
      skippedBound,
    });
    return { revoked, failed, skippedBound };
  },
});
