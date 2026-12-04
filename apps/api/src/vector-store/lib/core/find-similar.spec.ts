// Tests for findGlobalComplianceReference — the helper FRIA + conformity-
// checklist tasks use to ground citations in real statute text from the
// global compliance index. The function is a soft dependency (graceful
// degrade on failure), so these tests focus on the contract:
//   1. Filter shape (with and without framework).
//   2. minScore threshold honored.
//   3. Behaviour when vectorIndex is null (not configured).
//   4. Query errors return [] rather than throwing.

const queryMock = jest.fn();
const generateEmbeddingMock = jest.fn();

// Mutable holder so individual tests can null the vectorIndex export.
let mockVectorIndex: { query: jest.Mock } | null = {
  query: queryMock,
};

jest.mock('./route', () => ({
  vectorRouteFor: async () => ({
    index: mockVectorIndex,
    embedding: { model: {}, dimensions: 1024, index: 'eu', label: 'test' },
    routing: { confidential: false, provider: 'standard' },
  }),
}));

jest.mock('./generate-embedding', () => ({
  generateEmbedding: (...args: unknown[]) => generateEmbeddingMock(...args),
  batchGenerateEmbeddings: jest.fn(),
}));

import { findGlobalComplianceReference } from './find-similar';

describe('findGlobalComplianceReference', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVectorIndex = { query: queryMock };
    generateEmbeddingMock.mockResolvedValue([0.1, 0.2, 0.3]);
  });

  it('filters by organizationId="global" when no framework is specified', async () => {
    queryMock.mockResolvedValueOnce([]);

    await findGlobalComplianceReference('What is Article 27?', 'org_test');

    expect(queryMock).toHaveBeenCalledTimes(1);
    const call = queryMock.mock.calls[0]![0];
    expect(call.filter).toBe('organizationId = "global"');
    expect(call.topK).toBe(12);
    expect(call.includeMetadata).toBe(true);
  });

  it('narrows by framework with AND when framework is specified', async () => {
    queryMock.mockResolvedValueOnce([]);

    await findGlobalComplianceReference('Annex III categories', 'org_test', {
      framework: 'ai-act',
    });

    const call = queryMock.mock.calls[0]![0];
    expect(call.filter).toBe(
      'organizationId = "global" AND framework = "ai-act"',
    );
  });

  it('drops results below minScore and maps metadata to SimilarContentResult', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id: 'ai-act_art-27_chunk_0',
        score: 0.85,
        metadata: {
          content: 'Article 27 — FRIA...',
          sourceType: 'compliance_regulation',
          sourceId: 'ai-act_art-27_chunk_0',
          documentName: 'EU AI Act — Article 27',
        },
      },
      {
        id: 'ai-act_art-9_chunk_2',
        score: 0.42,
        metadata: {
          content: 'Risk management system...',
          sourceType: 'compliance_regulation',
          sourceId: 'ai-act_art-9_chunk_2',
          documentName: 'EU AI Act — Article 9',
        },
      },
      {
        id: 'noise_chunk',
        score: 0.1, // below default MIN_SIMILARITY_SCORE (0.2)
        metadata: { content: 'irrelevant', sourceId: 'noise_chunk' },
      },
    ]);

    const out = await findGlobalComplianceReference('FRIA Art. 27', 'org_test', {
      framework: 'ai-act',
    });

    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      id: 'ai-act_art-27_chunk_0',
      score: 0.85,
      content: 'Article 27 — FRIA...',
      documentName: 'EU AI Act — Article 27',
      sourceType: 'compliance_regulation',
    });
    expect(out[1]!.id).toBe('ai-act_art-9_chunk_2');
  });

  it('returns [] when vectorIndex is not configured', async () => {
    mockVectorIndex = null;

    const out = await findGlobalComplianceReference('anything', 'org_test');

    expect(out).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
    expect(generateEmbeddingMock).not.toHaveBeenCalled();
  });

  it('returns [] (no throw) when the Upstash query errors', async () => {
    queryMock.mockRejectedValueOnce(new Error('Upstash 503 — index unavailable'));

    const out = await findGlobalComplianceReference('FRIA scaffold context', 'org_test');

    expect(out).toEqual([]);
  });

  it('returns [] for an empty or whitespace-only question without calling Upstash', async () => {
    const out = await findGlobalComplianceReference('   ', 'org_test');

    expect(out).toEqual([]);
    expect(queryMock).not.toHaveBeenCalled();
    expect(generateEmbeddingMock).not.toHaveBeenCalled();
  });

  it('honors a custom topK and minScore', async () => {
    queryMock.mockResolvedValueOnce([
      {
        id: 'a',
        score: 0.5,
        metadata: { content: 'a', sourceId: 'a' },
      },
    ]);

    const out = await findGlobalComplianceReference('q', 'org_test', {
      topK: 3,
      minScore: 0.6,
    });

    const call = queryMock.mock.calls[0]![0];
    expect(call.topK).toBe(3);
    // 0.5 < custom minScore 0.6 → filtered out
    expect(out).toHaveLength(0);
  });
});
