import { createHash } from 'node:crypto';
import { db } from '@matproof/db';
import { Injectable, Logger } from '@nestjs/common';
import { AttachmentsService } from '../../attachments/attachments.service';
import { PolicyPdfRendererService } from '../../trust-portal/policy-pdf-renderer.service';
import type { BundleBuilder } from '../../evidence-bundles/bundle-builder';
import { sanitizeFilename } from './evidence-pdf-generator';

/**
 * Ceiling on the evidence bytes one bundle may carry.
 *
 * The archive itself streams to disk, so this is not a memory limit. It bounds
 * how long a synchronous download can hold a request open, and it stops a
 * single export from filling the container's disk. Collection stops at the
 * limit and says so in the manifest rather than truncating in silence.
 */
export const MAX_ARTIFACT_BYTES = 500 * 1024 * 1024;

export interface ArtifactCollectionResult {
  attachmentCount: number;
  policyCount: number;
  submissionCount: number;
  /** Paths we could not stand behind, with the reason. Never silently dropped. */
  warnings: string[];
  bytes: number;
  /** True when the size guard stopped collection before the end. */
  truncated: boolean;
}

/**
 * Puts the actual evidence into a bundle: uploaded files, published policies,
 * and evidence submissions.
 *
 * Before this existed an export contained only reports *about* automation
 * runs, so an organisation that had uploaded evidence but run no automations
 * got a 404 — which is what a customer hit: 64 tasks, 4 uploaded files, 0 runs.
 */
@Injectable()
export class EvidenceArtifactsService {
  private readonly logger = new Logger(EvidenceArtifactsService.name);

  constructor(
    private readonly attachments: AttachmentsService,
    private readonly policyPdf: PolicyPdfRendererService,
  ) {}

  /** True when the organisation has anything worth exporting beyond runs. */
  async hasArtifacts(organizationId: string): Promise<boolean> {
    const [attachments, policies, submissions] = await Promise.all([
      db.attachment.count({ where: { organizationId } }),
      db.policy.count({
        where: { organizationId, status: 'published', deletedAt: null },
      }),
      db.evidenceSubmission.count({ where: { organizationId } }),
    ]);
    return attachments + policies + submissions > 0;
  }

  async collect(
    builder: BundleBuilder,
    organizationId: string,
    organizationName: string,
  ): Promise<ArtifactCollectionResult> {
    const result: ArtifactCollectionResult = {
      attachmentCount: 0,
      policyCount: 0,
      submissionCount: 0,
      warnings: [],
      bytes: 0,
      truncated: false,
    };

    await this.addAttachments(builder, organizationId, result);
    await this.addPolicies(builder, organizationId, organizationName, result);
    await this.addSubmissions(builder, organizationId, result);

    return result;
  }

  /**
   * Adds uploaded files, each checked against the hash recorded at upload.
   *
   * A file whose hash no longer matches stays in the bundle and is flagged.
   * Dropping it would hide exactly the substitution the hash exists to catch.
   */
  private async addAttachments(
    builder: BundleBuilder,
    organizationId: string,
    result: ArtifactCollectionResult,
  ): Promise<void> {
    const attachments = await db.attachment.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        url: true,
        entityType: true,
        entityId: true,
        sha256Hash: true,
      },
      // Deterministic order so two exports of unchanged data agree.
      orderBy: { id: 'asc' },
    });

    for (const attachment of attachments) {
      if (result.bytes >= MAX_ARTIFACT_BYTES) {
        result.truncated = true;
        result.warnings.push(
          `artifacts/attachments/${attachment.id} (omitted: export exceeded ${MAX_ARTIFACT_BYTES} bytes)`,
        );
        continue;
      }

      const path = `artifacts/attachments/${attachment.entityType}/${attachment.id}-${sanitizeFilename(attachment.name)}${extensionOf(attachment.name)}`;

      let buffer: Buffer;
      try {
        buffer = await this.attachments.getObjectBuffer(attachment.url);
      } catch (error) {
        // Named in the manifest rather than skipped in silence: a reader must
        // see that a referenced artifact could not be produced.
        this.logger.warn(
          `Could not fetch attachment ${attachment.id} from storage: ${error}`,
        );
        result.warnings.push(`${path} (omitted: not retrievable from storage)`);
        continue;
      }

      const actual = createHash('sha256').update(buffer).digest('hex');
      const integrity = !attachment.sha256Hash
        ? 'unhashed'
        : attachment.sha256Hash === actual
          ? 'verified'
          : 'mismatch';

      if (integrity === 'mismatch') {
        this.logger.error(
          `Attachment ${attachment.id} hash mismatch: stored ${attachment.sha256Hash}, actual ${actual}`,
        );
      }

      await builder.add(path, buffer, {
        kind: 'artifact',
        source: { type: 'attachment', id: attachment.id },
        // An artifact is its own content: the bytes are the evidence.
        contentSha256: actual,
        integrity,
      });

      result.attachmentCount += 1;
      result.bytes += buffer.length;
    }
  }

  /** Published policies only. A draft is not evidence of anything. */
  private async addPolicies(
    builder: BundleBuilder,
    organizationId: string,
    organizationName: string,
    result: ArtifactCollectionResult,
  ): Promise<void> {
    const policies = await db.policy.findMany({
      where: {
        organizationId,
        status: 'published',
        deletedAt: null,
        isArchived: false,
        archivedAt: null,
      },
      select: { id: true, name: true, content: true, lastPublishedAt: true },
      orderBy: { name: 'asc' },
    });

    if (policies.length === 0) {
      return;
    }

    try {
      const pdf = this.policyPdf.renderPoliciesPdfBuffer(
        policies.map((p) => ({ name: p.name, content: p.content })),
        organizationName,
        null,
        policies.length,
      );

      await builder.add('reports/policies.pdf', pdf, {
        kind: 'report',
        source: { type: 'policy', id: organizationId },
        // The PDF carries a render timestamp, so the stable identity of the
        // evidence is the policy content itself.
        contentSha256: createHash('sha256')
          .update(
            JSON.stringify(
              policies.map((p) => [
                p.id,
                p.name,
                p.lastPublishedAt?.toISOString() ?? null,
              ]),
            ),
          )
          .digest('hex'),
      });

      result.policyCount = policies.length;
      result.bytes += pdf.length;
    } catch (error) {
      this.logger.warn(`Could not render policies PDF: ${error}`);
      result.warnings.push('reports/policies.pdf (omitted: render failed)');
    }
  }

  private async addSubmissions(
    builder: BundleBuilder,
    organizationId: string,
    result: ArtifactCollectionResult,
  ): Promise<void> {
    const submissions = await db.evidenceSubmission.findMany({
      where: { organizationId },
      select: {
        id: true,
        formType: true,
        status: true,
        category: true,
        data: true,
        validUntil: true,
        reviewReason: true,
        submittedAt: true,
        reviewedAt: true,
      },
      orderBy: { id: 'asc' },
    });

    for (const submission of submissions) {
      await builder.addJson(`data/submissions/${submission.id}.json`, submission, {
        kind: 'data',
        source: { type: 'evidence_submission', id: submission.id },
      });
      result.submissionCount += 1;
    }
  }
}

/** Keeps the original extension, which sanitizeFilename strips. */
function extensionOf(name: string): string {
  const match = /\.([A-Za-z0-9]{1,8})$/.exec(name);
  return match ? `.${match[1].toLowerCase()}` : '';
}
