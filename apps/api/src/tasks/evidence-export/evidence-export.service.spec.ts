jest.mock('@matproof/db', () => ({
  db: {
    organization: { findUnique: jest.fn() },
    task: { findMany: jest.fn(), findFirst: jest.fn() },
    integrationCheckRun: { count: jest.fn(), findMany: jest.fn() },
    evidenceAutomationRun: { findMany: jest.fn() },
  },
}));

import { NotFoundException } from '@nestjs/common';
import { db } from '@matproof/db';
import { EvidenceExportService } from './evidence-export.service';

const anyDb = db as unknown as Record<string, Record<string, jest.Mock>>;
const ORG = 'org_1';

/**
 * The organisation export used to ask one question: "are there automation
 * runs?" An organisation with 64 tasks and four uploaded files but no runs was
 * told it had no evidence, while its files sat in storage. That happened to a real customer.
 */
describe('EvidenceExportService.exportOrganizationEvidenceZip', () => {
  let service: EvidenceExportService;
  let hasArtifacts: jest.Mock;
  let collect: jest.Mock;
  let record: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    anyDb.organization.findUnique.mockResolvedValue({ name: 'Acme GmbH' });
    anyDb.task.findMany.mockResolvedValue([]);
    anyDb.integrationCheckRun.count.mockResolvedValue(0);

    hasArtifacts = jest.fn().mockResolvedValue(false);
    collect = jest.fn().mockResolvedValue({
      attachmentCount: 0,
      policyCount: 0,
      submissionCount: 0,
      warnings: [],
      bytes: 0,
      truncated: false,
    });
    record = jest.fn().mockResolvedValue(undefined);

    service = new EvidenceExportService(
      { isEnabled: false, signDigest: jest.fn() } as never,
      { record } as never,
      { hasArtifacts, collect } as never,
    );
  });

  it('still reports nothing when the organisation genuinely has nothing', async () => {
    await expect(service.exportOrganizationEvidenceZip(ORG)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('exports when there are uploaded files but no automation runs', async () => {
    hasArtifacts.mockResolvedValue(true);
    collect.mockResolvedValue({
      attachmentCount: 4,
      policyCount: 0,
      submissionCount: 0,
      warnings: [],
      bytes: 4096,
      truncated: false,
    });

    const result = await service.exportOrganizationEvidenceZip(ORG);

    expect(result.bundleDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(result.zipBytes).toBeGreaterThan(0);
    await result.dispose();
  });

  it('records the artifact counts in the manifest scope', async () => {
    hasArtifacts.mockResolvedValue(true);
    collect.mockResolvedValue({
      attachmentCount: 4,
      policyCount: 2,
      submissionCount: 1,
      warnings: ['artifacts/attachments/task/att_9-x.pdf (omitted: not retrievable from storage)'],
      bytes: 4096,
      truncated: false,
    });

    const result = await service.exportOrganizationEvidenceZip(ORG);

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        manifest: expect.objectContaining({
          scope: expect.objectContaining({
            attachmentCount: 4,
            policyCount: 2,
            submissionCount: 1,
            // A file we could not produce is named, not dropped in silence.
            integrityWarnings: expect.arrayContaining([
              expect.stringContaining('not retrievable'),
            ]),
          }),
        }),
      }),
    );
    await result.dispose();
  });

  it('surfaces held runs so a gap is not read as a pass', async () => {
    hasArtifacts.mockResolvedValue(true);
    anyDb.integrationCheckRun.count.mockResolvedValue(3);

    const result = await service.exportOrganizationEvidenceZip(ORG);

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        manifest: expect.objectContaining({
          scope: expect.objectContaining({ heldRuns: 3 }),
        }),
      }),
    );
    await result.dispose();
  });

  it('ships unsigned rather than failing when no key is configured', async () => {
    hasArtifacts.mockResolvedValue(true);

    const result = await service.exportOrganizationEvidenceZip(ORG);

    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ signature: null }),
    );
    await result.dispose();
  });

  it('hands back a path on disk, never a buffer in memory', async () => {
    hasArtifacts.mockResolvedValue(true);

    const result = await service.exportOrganizationEvidenceZip(ORG);

    expect(typeof result.zipPath).toBe('string');
    expect(result).not.toHaveProperty('fileBuffer');
    await result.dispose();
  });
});
