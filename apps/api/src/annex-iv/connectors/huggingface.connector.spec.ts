import { BadRequestException } from '@nestjs/common';
import { HuggingFaceConnector } from './huggingface.connector';

describe('HuggingFaceConnector', () => {
  let connector: HuggingFaceConnector;

  beforeEach(() => {
    connector = new HuggingFaceConnector();
    jest.restoreAllMocks();
  });

  // ---------- mapToAnnexIvPatch (pure) ----------

  describe('mapToAnnexIvPatch', () => {
    it('extracts architecture from pipeline_tag + library_name + tags', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          pipeline_tag: 'text-generation',
          library_name: 'transformers',
          tags: ['llama', 'causal-lm', 'pytorch'],
        },
        'meta-llama/Llama-2-7b',
      );
      expect(patch.detailedDescription?.systemArchitecture).toContain(
        'pipeline: text-generation',
      );
      expect(patch.detailedDescription?.systemArchitecture).toContain(
        'library: transformers',
      );
    });

    it('detects PyTorch as a third-party tool from tags', () => {
      const patch = connector.mapToAnnexIvPatch(
        { tags: ['pytorch', 'transformers', 'random-other-tag'] },
        'x',
      );
      const tools = patch.detailedDescription?.thirdPartyTools;
      expect(tools).toBeDefined();
      const names = tools!.map((t) => t.name);
      expect(names).toContain('PyTorch');
      expect(names).toContain('Hugging Face Transformers');
    });

    it('maps cardData.intended_use into generalDescription.intendedPurpose', () => {
      const patch = connector.mapToAnnexIvPatch(
        { cardData: { intended_use: 'Pre-screen CVs against role criteria.' } },
        'x',
      );
      expect(patch.generalDescription?.intendedPurpose).toBe(
        'Pre-screen CVs against role criteria.',
      );
    });

    it('truncates very long intended_use to 2000 chars', () => {
      const longText = 'A'.repeat(3000);
      const patch = connector.mapToAnnexIvPatch(
        { cardData: { intended_use: longText } },
        'x',
      );
      expect(patch.generalDescription?.intendedPurpose?.length).toBeLessThanOrEqual(
        2003, // 2000 + "..."
      );
      expect(patch.generalDescription?.intendedPurpose?.endsWith('...')).toBe(true);
    });

    it('maps cardData.limitations into performanceLimitations.knownLimitations', () => {
      const patch = connector.mapToAnnexIvPatch(
        { cardData: { limitations: 'May exhibit gender bias on certain prompts.' } },
        'x',
      );
      expect(patch.performanceLimitations?.knownLimitations).toContain(
        'May exhibit gender bias on certain prompts.',
      );
    });

    it('maps cardData.language into geographicLimitations', () => {
      const patch = connector.mapToAnnexIvPatch(
        { cardData: { language: ['en', 'fr'] } },
        'x',
      );
      expect(patch.performanceLimitations?.geographicLimitations).toEqual([
        'language: en',
        'language: fr',
      ]);
    });

    it('extracts performance metrics from cardData.model-index', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          cardData: {
            'model-index': [
              {
                results: [
                  {
                    task: { type: 'text-classification' },
                    dataset: { name: 'SST-2' },
                    metrics: [
                      { type: 'accuracy', value: 0.92 },
                      { type: 'f1', value: 0.91 },
                    ],
                  },
                ],
              },
            ],
          },
        },
        'x',
      );
      const metrics = patch.performanceLimitations?.performanceMetrics ?? [];
      expect(metrics).toHaveLength(2);
      expect(metrics[0].name).toContain('accuracy');
      expect(metrics[0].rationale).toBe('dataset: SST-2');
    });

    it('captures license under standardsApplied.commonSpecifications', () => {
      const patch = connector.mapToAnnexIvPatch(
        { license: 'apache-2.0' },
        'x',
      );
      expect(patch.standardsApplied?.commonSpecifications).toContain(
        'License: apache-2.0',
      );
    });

    it('returns an empty patch when raw has no recognisable fields', () => {
      const patch = connector.mapToAnnexIvPatch({}, 'x');
      expect(patch).toEqual({});
    });
  });

  // ---------- fetchModelMetadata (uses fetch) ----------

  describe('fetchModelMetadata', () => {
    it('rejects entity IDs with whitespace or schemes', async () => {
      await expect(connector.fetchModelMetadata('')).rejects.toThrow(
        BadRequestException,
      );
      await expect(connector.fetchModelMetadata('foo bar')).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        connector.fetchModelMetadata('https://evil.example/model'),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns the patch + raw on a 200 response', async () => {
      const raw = {
        id: 'meta-llama/Llama-2-7b',
        pipeline_tag: 'text-generation',
        library_name: 'transformers',
        tags: ['pytorch'],
        license: 'llama2',
      };
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => raw,
      } as unknown as Response);

      const result = await connector.fetchModelMetadata('meta-llama/Llama-2-7b');
      expect(result.source).toBe('huggingface');
      expect(result.entityId).toBe('meta-llama/Llama-2-7b');
      expect(result.raw).toEqual(raw);
      expect(result.patch.standardsApplied?.commonSpecifications).toContain(
        'License: llama2',
      );
    });

    it('maps a 404 to a clear BadRequest', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => '',
      } as unknown as Response);
      await expect(
        connector.fetchModelMetadata('nope/does-not-exist'),
      ).rejects.toThrow(/not found/);
    });

    it('maps a 401/403 to a clear "set HUGGINGFACE_API_TOKEN" message', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => '',
      } as unknown as Response);
      await expect(
        connector.fetchModelMetadata('private/model'),
      ).rejects.toThrow(/HUGGINGFACE_API_TOKEN/);
    });
  });
});
