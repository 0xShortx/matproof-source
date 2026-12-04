import { EvidenceFormType as DbEvidenceFormType } from '@matproof/db';
import {
  CONFLUENCE_SNAPSHOT_MAX_CHARS,
  evidenceFormDefinitions,
  evidenceFormSubmissionSchemaMap,
  evidenceFormTypeSchema,
} from '@matproof/company';
import {
  toDbEvidenceFormType,
  toExternalEvidenceFormType,
} from './evidence-form-type-map';

/**
 * Confluence pages as evidence — see `plan-confluence-evidence-2026-08-11.md`.
 *
 * The point of this evidence type is that it survives the source page. These
 * tests hold that promise to the two things that would quietly break it:
 * retention pruning the snapshot body, and the page disappearing.
 */

const schema = evidenceFormSubmissionSchemaMap['confluence-page'];

const approved = {
  submissionDate: '2026-08-11',
  pageId: '123456',
  spaceKey: 'SEC',
  title: 'Information Security Policy',
  url: 'https://acme.atlassian.net/wiki/spaces/SEC/pages/123456',
  version: 12,
  snapshotHtml: '<h1>Information Security Policy</h1>',
  snapshotText: 'Information Security Policy',
  snapshotTakenAt: '2026-08-11T10:00:00.000Z',
};

describe('confluence-page evidence data', () => {
  it('accepts an approved snapshot and defaults the two choices', () => {
    const parsed = schema.parse(approved);

    // Default is the louder option on purpose: quieter is not better when the
    // question is whether the evidence still says what it said.
    expect(parsed.onSourceChange).toBe('require_reapproval');
    expect(parsed.sourceState).toBe('live');
    expect(parsed.history).toEqual([]);
  });

  it('still validates after retention prunes the snapshot body', () => {
    const { snapshotHtml, snapshotText, ...pruned } = approved;

    const parsed = schema.parse({
      ...pruned,
      snapshotPrunedAt: '2029-08-11T10:00:00.000Z',
      history: [
        { version: 12, recordedAt: approved.snapshotTakenAt, event: 'approved' },
        { version: 12, recordedAt: '2029-08-11T10:00:00.000Z', event: 'pruned' },
      ],
    });

    // Metadata is the audit trail and is kept for the life of the submission.
    // If this ever fails, retention turns old evidence into unreadable rows.
    expect(parsed.version).toBe(12);
    expect(parsed.history).toHaveLength(2);
    expect(parsed.snapshotHtml).toBeUndefined();
  });

  it('still validates when the source page is gone', () => {
    for (const sourceState of ['changed', 'deleted', 'unreachable'] as const) {
      const parsed = schema.parse({ ...approved, sourceState });
      expect(parsed.sourceState).toBe(sourceState);
      // The snapshot is the evidence, so it survives the page.
      expect(parsed.snapshotHtml).toBe(approved.snapshotHtml);
    }
  });

  it('rejects a snapshot body over the cap instead of storing it', () => {
    const oversized = {
      ...approved,
      snapshotHtml: 'x'.repeat(CONFLUENCE_SNAPSHOT_MAX_CHARS + 1),
    };

    expect(schema.safeParse(oversized).success).toBe(false);
    expect(
      schema.safeParse({
        ...approved,
        snapshotHtml: 'x'.repeat(CONFLUENCE_SNAPSHOT_MAX_CHARS),
      }).success,
    ).toBe(true);
  });

  it('requires the page reference — a link-less snapshot is not traceable', () => {
    for (const key of ['pageId', 'spaceKey', 'title', 'url', 'snapshotTakenAt']) {
      const { [key]: _removed, ...missing } = approved as Record<string, unknown>;
      expect(schema.safeParse(missing).success).toBe(false);
    }
  });

  it('rejects a snapshot timestamp that is not a real date', () => {
    expect(
      schema.safeParse({ ...approved, snapshotTakenAt: 'last tuesday' }).success,
    ).toBe(false);
  });
});

describe('confluence-page wiring', () => {
  it('round-trips through the database enum', () => {
    expect(toDbEvidenceFormType('confluence-page')).toBe(
      DbEvidenceFormType.confluence_page,
    );
    expect(toExternalEvidenceFormType(DbEvidenceFormType.confluence_page)).toBe(
      'confluence-page',
    );
  });

  it('is a known form type with a definition', () => {
    expect(evidenceFormTypeSchema.safeParse('confluence-page').success).toBe(true);
    expect(evidenceFormDefinitions['confluence-page']).toBeDefined();
  });

  it('is system managed, so nobody can hand-fill a snapshot that was never taken', () => {
    const definition = evidenceFormDefinitions['confluence-page'];

    expect(definition.systemManaged).toBe(true);
    expect(definition.hidden).toBe(true);
    expect(definition.portalAccessible).toBe(false);
  });
});
