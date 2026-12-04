jest.mock('@matproof/db', () => ({
  db: {
    attachment: { aggregate: jest.fn(), count: jest.fn() },
    user: { findUnique: jest.fn() },
  },
}));
jest.mock('../../email/resend', () => ({ sendEmail: jest.fn() }));

import { PayloadTooLargeException } from '@nestjs/common';
import { db } from '@matproof/db';
import { sendEmail } from '../../email/resend';
import {
  BUNDLE_LINK_EXPIRY_SECONDS,
  EvidenceExportDeliveryService,
  GENERATED_CONTENT_ALLOWANCE_BYTES,
  HARD_EXPORT_LIMIT_BYTES,
  SYNC_EXPORT_LIMIT_BYTES,
  UNKNOWN_ATTACHMENT_BYTES,
} from './evidence-export-delivery.service';

const anyDb = db as unknown as Record<string, Record<string, jest.Mock>>;
const MB = 1024 * 1024;

describe('EvidenceExportDeliveryService', () => {
  let service: EvidenceExportDeliveryService;
  let exportOrganizationEvidenceZip: jest.Mock;
  let uploadToS3: jest.Mock;
  let getPresignedDownloadUrl: jest.Mock;
  let dispose: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    anyDb.attachment.aggregate.mockResolvedValue({ _sum: { bytes: 0 } });
    anyDb.attachment.count.mockResolvedValue(0);

    dispose = jest.fn().mockResolvedValue(undefined);
    exportOrganizationEvidenceZip = jest.fn().mockResolvedValue({
      zipPath: __filename, // any readable file; only its bytes are read
      zipBytes: 1234,
      filename: 'acme_all-evidence_2026-08-13.zip',
      mimeType: 'application/zip',
      bundleDigest: `sha256:${'a'.repeat(64)}`,
      dispose,
    });
    uploadToS3 = jest.fn().mockResolvedValue('org_1/attachments/x/y/bundle.zip');
    getPresignedDownloadUrl = jest.fn().mockResolvedValue('https://s3/signed');

    service = new EvidenceExportDeliveryService(
      { exportOrganizationEvidenceZip } as never,
      { uploadToS3, getPresignedDownloadUrl } as never,
    );
  });

  describe('route', () => {
    it('streams a small export on the request', async () => {
      anyDb.attachment.aggregate.mockResolvedValue({ _sum: { bytes: 5 * MB } });

      expect((await service.route('org_1')).mode).toBe('sync');
    });

    it('queues an export past the synchronous limit', async () => {
      anyDb.attachment.aggregate.mockResolvedValue({
        _sum: { bytes: SYNC_EXPORT_LIMIT_BYTES + 1 },
      });

      expect((await service.route('org_1')).mode).toBe('async');
    });

    it('counts generated reports on top of the uploaded files', async () => {
      anyDb.attachment.aggregate.mockResolvedValue({ _sum: { bytes: 7 * MB } });

      expect((await service.route('org_1')).predictedBytes).toBe(
        7 * MB + GENERATED_CONTENT_ALLOWANCE_BYTES,
      );
    });

    it('assumes a size for uploads that predate the bytes column', async () => {
      anyDb.attachment.count.mockResolvedValue(3);

      // Guessing high can only push work to the background path, never hold a
      // request open that should not have been.
      expect((await service.route('org_1')).predictedBytes).toBe(
        3 * UNKNOWN_ATTACHMENT_BYTES + GENERATED_CONTENT_ALLOWANCE_BYTES,
      );
    });

    it('refuses before building rather than after', async () => {
      anyDb.attachment.aggregate.mockResolvedValue({
        _sum: { bytes: HARD_EXPORT_LIMIT_BYTES + 1 },
      });

      await expect(service.route('org_1')).rejects.toThrow(
        PayloadTooLargeException,
      );
      expect(exportOrganizationEvidenceZip).not.toHaveBeenCalled();
    });

    it('treats an organisation with no attachments as synchronous', async () => {
      anyDb.attachment.aggregate.mockResolvedValue({ _sum: { bytes: null } });

      expect((await service.route('org_1')).mode).toBe('sync');
    });
  });

  describe('recipientEmail', () => {
    it('is null for an API-key request, which has no user', async () => {
      expect(await service.recipientEmail(undefined)).toBeNull();
      expect(anyDb.user.findUnique).not.toHaveBeenCalled();
    });

    it('resolves the address from the user id', async () => {
      anyDb.user.findUnique.mockResolvedValue({ email: 'a@example.test' });

      expect(await service.recipientEmail('usr_1')).toBe('a@example.test');
    });
  });

  describe('buildAndDeliver', () => {
    it('uploads the bundle and emails a link that outlives the message', async () => {
      await service.buildAndDeliver({
        organizationId: 'org_1',
        recipientEmail: 'a@example.test',
      });

      expect(uploadToS3).toHaveBeenCalled();
      // The default 15-minute signed URL would be dead before most people
      // opened the email.
      expect(getPresignedDownloadUrl).toHaveBeenCalledWith(
        expect.any(String),
        BUNDLE_LINK_EXPIRY_SECONDS,
      );
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'a@example.test', system: true }),
      );
    });

    it('removes the temporary bundle even when the upload fails', async () => {
      uploadToS3.mockRejectedValue(new Error('S3 down'));

      await expect(
        service.buildAndDeliver({
          organizationId: 'org_1',
          recipientEmail: 'a@example.test',
        }),
      ).rejects.toThrow('S3 down');

      expect(dispose).toHaveBeenCalled();
    });

    it('removes the temporary bundle on success', async () => {
      await service.buildAndDeliver({
        organizationId: 'org_1',
        recipientEmail: 'a@example.test',
      });

      expect(dispose).toHaveBeenCalled();
    });
  });
});
