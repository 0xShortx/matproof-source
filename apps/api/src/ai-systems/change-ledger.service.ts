import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { db, AiModificationVerdict, AnnexIvStatus } from '@matproof/db';
import {
  assessModification,
  requiresReview,
  type AssessmentContext,
  type ModificationSnapshot,
} from './substantial-modification';

/**
 * Append-only change ledger for AI systems.
 *
 * Every compliance-relevant mutation of an AiSystem — by a user, by a
 * connector sync, by a classification run — is recorded here together with a
 * substantial-modification verdict (Art. 3(23) / 43(4) / 111). The ledger is
 * what lets a provider answer "did this change void our Art. 111 exemption?"
 * for any past date, and it is the source the Annex IV §6 lifecycle record is
 * drafted from.
 */
@Injectable()
export class ChangeLedgerService {
  private readonly logger = new Logger(ChangeLedgerService.name);

  /**
   * Project an AiSystem row onto the compliance-relevant snapshot the rule
   * engine compares. Fields the caller cannot observe stay `undefined` so they
   * are excluded from the diff rather than read as a change.
   */
  snapshotFromAiSystem(system: Record<string, unknown> | null): ModificationSnapshot | null {
    if (!system) return null;
    return {
      purpose: (system.purpose as string | null) ?? null,
      riskCategory: (system.riskCategory as string | null) ?? null,
      annexIiiCategory: (system.annexIiiCategory as string | null) ?? null,
      provider: (system.provider as string | null) ?? null,
      providerType: (system.providerType as string | null) ?? null,
      version: (system.version as string | null) ?? null,
      humanOversightType: (system.humanOversightType as string | null) ?? null,
      isGpaiModel: (system.isGpaiModel as boolean | null) ?? null,
      gpaiHasSystemicRisk: (system.gpaiHasSystemicRisk as boolean | null) ?? null,
      gpaiEstimatedFlops: (system.gpaiEstimatedFlops as string | null) ?? null,
      gpaiTrainingDataSummary: (system.gpaiTrainingDataSummary as string | null) ?? null,
    };
  }

  /**
   * Assess a change and append it to the ledger.
   *
   * Never throws: the mutation being recorded has already been committed, so
   * failing here would surface an error for work that actually succeeded. A
   * failed write is logged at error level (and therefore reaches Sentry) rather
   * than swallowed — a missing ledger row is a compliance gap, not a nuisance.
   */
  async record(params: {
    aiSystemId: string;
    organizationId: string;
    changeType: string;
    before: ModificationSnapshot | null;
    after: ModificationSnapshot | null;
    changedById?: string | null;
    ctx?: AssessmentContext;
  }) {
    const { aiSystemId, organizationId, changeType, before, after, changedById, ctx } =
      params;

    try {
      const assessment = assessModification(before, after, ctx ?? {});

      // Nothing moved and nothing to explain — do not write a row. An audit
      // trail full of no-op entries is harder to review, not more complete.
      if (
        assessment.verdict === AiModificationVerdict.none &&
        assessment.changedFields.length === 0 &&
        changeType === 'updated'
      ) {
        return null;
      }

      const entry = await db.aiSystemChangeLog.create({
        data: {
          aiSystemId,
          organizationId,
          changedById: changedById ?? null,
          changeType,
          before: (before as object) ?? undefined,
          after: (after as object) ?? undefined,
          changedFields: assessment.changedFields,
          verdict: assessment.verdict,
          rationale: assessment.rationale,
          triggeredBy: assessment.triggeredBy,
        },
      });

      if (requiresReview(assessment.verdict)) {
        await this.flagTechnicalFile(aiSystemId, assessment.verdict);
      }

      this.logger.log(
        `Change ledger: ${changeType} on ${aiSystemId} -> ${assessment.verdict}` +
          (assessment.triggeredBy.length
            ? ` (${assessment.triggeredBy.join(', ')})`
            : ''),
      );

      return entry;
    } catch (error) {
      this.logger.error(
        `Failed to record change ledger entry for AI system ${aiSystemId} (${changeType}):`,
        error,
      );
      return null;
    }
  }

  /**
   * Drive the Annex IV document to `needs_update` so the technical file
   * visibly stops claiming to describe the current system. Art. 11 requires the
   * documentation to be kept up to date throughout the lifecycle; a stale file
   * that still reads `complete` is the failure mode this whole module exists to
   * prevent.
   */
  private async flagTechnicalFile(aiSystemId: string, verdict: AiModificationVerdict) {
    const doc = await db.annexIvDocument.findUnique({
      where: { aiSystemId },
      select: { id: true, status: true },
    });

    if (!doc) return;
    // An archived document describes a retired system — leave it alone.
    if (doc.status === AnnexIvStatus.archived) return;
    if (doc.status === AnnexIvStatus.needs_update) return;

    await db.annexIvDocument.update({
      where: { id: doc.id },
      data: { status: AnnexIvStatus.needs_update },
    });

    this.logger.log(
      `Annex IV document ${doc.id} flagged needs_update (verdict: ${verdict})`,
    );
  }

  /** Ledger for one AI system, newest first. */
  async listForAiSystem(aiSystemId: string, organizationId: string) {
    return db.aiSystemChangeLog.findMany({
      where: { aiSystemId, organizationId },
      orderBy: { changedAt: 'desc' },
      include: {
        changedBy: { select: { id: true, user: { select: { name: true, email: true } } } },
        reviewedBy: { select: { id: true, user: { select: { name: true, email: true } } } },
      },
    });
  }

  /** Entries still awaiting human sign-off, across the org. Drives the tripwire banner. */
  async listUnreviewed(organizationId: string) {
    return db.aiSystemChangeLog.findMany({
      where: {
        organizationId,
        reviewedAt: null,
        verdict: {
          in: [AiModificationVerdict.substantial, AiModificationVerdict.needs_review],
        },
      },
      orderBy: { changedAt: 'desc' },
      include: { aiSystem: { select: { id: true, name: true } } },
    });
  }

  /**
   * Record a reviewer's decision on an entry.
   *
   * This is the one permitted UPDATE on an append-only table: it records a
   * human decision rather than rewriting what happened. The original verdict,
   * rationale and snapshots are never modified — a reviewer who disagrees sets
   * `finalVerdict`, and both the engine's answer and the human's remain visible.
   */
  async review(params: {
    entryId: string;
    organizationId: string;
    // Optional: an API-key caller has no member context. The sign-off is still
    // recorded, attributed to no one rather than refused.
    memberId?: string | null;
    finalVerdict?: AiModificationVerdict;
    note?: string;
  }) {
    const { entryId, organizationId, memberId, finalVerdict, note } = params;

    const entry = await db.aiSystemChangeLog.findFirst({
      where: { id: entryId, organizationId },
    });
    if (!entry) throw new NotFoundException('Change ledger entry not found');

    return db.aiSystemChangeLog.update({
      where: { id: entryId },
      data: {
        reviewedById: memberId ?? null,
        reviewedAt: new Date(),
        ...(finalVerdict ? { verdict: finalVerdict } : {}),
        ...(note
          ? { rationale: `${entry.rationale ?? ''}\n\nReviewer: ${note}`.trim() }
          : {}),
      },
    });
  }
}
