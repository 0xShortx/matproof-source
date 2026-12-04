import { readFile } from 'node:fs/promises';
import { db } from '@matproof/db';
import { Injectable, Logger, PayloadTooLargeException } from '@nestjs/common';
import { AttachmentsService } from '../../attachments/attachments.service';
import { sendEmail } from '../../email/resend';
import EvidenceBundleReady from '../../email/templates/evidence-bundle-ready';
import { EvidenceExportService } from './evidence-export.service';

/**
 * Under this, the bundle streams straight back on the request.
 *
 * A synchronous download has to finish inside the proxy's response window, and
 * the user is sitting there watching it. Past this point the wait stops being
 * reasonable and the export moves to a job.
 */
export const SYNC_EXPORT_LIMIT_BYTES = 100 * 1024 * 1024;

/** Above this we refuse outright rather than start work that cannot finish. */
export const HARD_EXPORT_LIMIT_BYTES = 20 * 1024 * 1024 * 1024;

/**
 * Assumed size of an attachment uploaded before `Attachment.bytes` existed.
 *
 * Guessing high is the safe direction: it can only push an export onto the
 * background path, never hold a request open that should not have been.
 */
export const UNKNOWN_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** Rough allowance for the PDFs and JSON we generate on top of the artifacts. */
export const GENERATED_CONTENT_ALLOWANCE_BYTES = 10 * 1024 * 1024;

/**
 * How long the emailed download link stays valid. Seven days is the ceiling
 * SigV4 allows, and the email says so — the default 15 minutes would leave the
 * link dead before most people opened the message.
 */
export const BUNDLE_LINK_EXPIRY_SECONDS = 7 * 24 * 60 * 60;

export type ExportRoute =
  | { mode: 'sync'; predictedBytes: number }
  | { mode: 'async'; predictedBytes: number };

@Injectable()
export class EvidenceExportDeliveryService {
  private readonly logger = new Logger(EvidenceExportDeliveryService.name);

  constructor(
    private readonly exportService: EvidenceExportService,
    private readonly attachments: AttachmentsService,
  ) {}

  /**
   * Decides how an organisation export should be delivered, before building it.
   *
   * The point of predicting rather than measuring is that measuring means
   * building, and building a 20 GB bundle to then refuse it is the failure
   * mode this avoids.
   */
  async route(organizationId: string): Promise<ExportRoute> {
    const [known, unknown] = await Promise.all([
      db.attachment.aggregate({
        where: { organizationId, bytes: { not: null } },
        _sum: { bytes: true },
      }),
      db.attachment.count({ where: { organizationId, bytes: null } }),
    ]);

    const predictedBytes =
      (known._sum.bytes ?? 0) +
      unknown * UNKNOWN_ATTACHMENT_BYTES +
      GENERATED_CONTENT_ALLOWANCE_BYTES;

    if (predictedBytes > HARD_EXPORT_LIMIT_BYTES) {
      throw new PayloadTooLargeException(
        `This export is about ${Math.round(predictedBytes / 1024 / 1024 / 1024)} GB, above the ${HARD_EXPORT_LIMIT_BYTES / 1024 / 1024 / 1024} GB limit. Export a single framework or task instead.`,
      );
    }

    return {
      mode: predictedBytes <= SYNC_EXPORT_LIMIT_BYTES ? 'sync' : 'async',
      predictedBytes,
    };
  }

  /**
   * The address a queued bundle should be mailed to.
   *
   * Returns null for an API-key request: there is no user behind it, so there
   * is nobody to notify and the caller must be told rather than left waiting.
   */
  async recipientEmail(userId: string | undefined): Promise<string | null> {
    if (!userId) {
      return null;
    }
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return user?.email ?? null;
  }

  /**
   * Builds an organisation bundle, parks it in storage, and emails a link.
   *
   * Runs from a background job, so nothing here is racing a request timeout.
   * The temporary file is removed whether or not the upload succeeds.
   */
  async buildAndDeliver(params: {
    organizationId: string;
    recipientEmail: string;
    includeRawJson?: boolean;
  }): Promise<{ bundleDigest: string; bytes: number; s3Key: string }> {
    const result = await this.exportService.exportOrganizationEvidenceZip(
      params.organizationId,
      { includeRawJson: params.includeRawJson },
    );

    try {
      // Read once from the temp file. The bundle is already bounded by
      // HARD_EXPORT_LIMIT_BYTES, and the S3 client needs a body it can sign.
      const buffer = await readFile(result.zipPath);

      const s3Key = await this.attachments.uploadToS3(
        buffer,
        result.filename,
        'application/zip',
        params.organizationId,
        'evidence_bundle',
        result.bundleDigest.replace('sha256:', ''),
      );

      const downloadUrl = await this.attachments.getPresignedDownloadUrl(
        s3Key,
        BUNDLE_LINK_EXPIRY_SECONDS,
      );

      await sendEmail({
        to: params.recipientEmail,
        subject: `Your evidence bundle is ready (${result.filename})`,
        system: true,
        react: EvidenceBundleReady({
          filename: result.filename,
          downloadUrl,
          bundleDigest: result.bundleDigest,
          bytes: result.zipBytes,
        }),
      });

      this.logger.log('Evidence bundle delivered by email', {
        organizationId: params.organizationId,
        bundleDigest: result.bundleDigest,
        bytes: result.zipBytes,
      });

      return {
        bundleDigest: result.bundleDigest,
        bytes: result.zipBytes,
        s3Key,
      };
    } finally {
      await result.dispose();
    }
  }
}
