import { BadRequestException } from '@nestjs/common';
import { MlflowConnector } from './mlflow.connector';

describe('MlflowConnector', () => {
  let connector: MlflowConnector;

  beforeEach(() => {
    connector = new MlflowConnector();
    jest.restoreAllMocks();
  });

  // ---------- entity ID parsing ----------

  describe('parseEntityId (via fetchModelMetadata)', () => {
    it('rejects empty or whitespace IDs', async () => {
      await expect(
        connector.fetchModelMetadata('', { serverUrl: 'https://x' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        connector.fetchModelMetadata('  ', { serverUrl: 'https://x' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects IDs without a version', async () => {
      await expect(
        connector.fetchModelMetadata('just-the-name', {
          serverUrl: 'https://x',
        }),
      ).rejects.toThrow(/version/);
    });

    it('rejects stage-suffix entity IDs (not supported yet)', async () => {
      await expect(
        connector.fetchModelMetadata('fraud-detector@Production', {
          serverUrl: 'https://x',
        }),
      ).rejects.toThrow(/stage suffixes/);
    });

    it('rejects non-numeric versions', async () => {
      await expect(
        connector.fetchModelMetadata('model/latest', {
          serverUrl: 'https://x',
        }),
      ).rejects.toThrow(/numeric version/);
    });
  });

  describe('serverUrl validation', () => {
    it('requires config.serverUrl', async () => {
      await expect(
        connector.fetchModelMetadata('model/1'),
      ).rejects.toThrow(/serverUrl/);
    });
  });

  // ---------- mapToAnnexIvPatch (pure) ----------

  describe('mapToAnnexIvPatch', () => {
    it('maps registered_model.description to intended purpose', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          registeredModel: {
            registered_model: { description: 'Detects fraudulent transactions.' },
          },
          modelVersion: null,
          run: null,
        },
        'fraud-detector/3',
      );
      expect(patch.generalDescription?.intendedPurpose).toBe(
        'Detects fraudulent transactions.',
      );
    });

    it('builds architecture summary from run params + artifact source', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          registeredModel: null,
          modelVersion: {
            model_version: { source: 's3://bucket/fraud-detector/3/artifacts' },
          },
          run: {
            run: {
              data: {
                params: [
                  { key: 'learning_rate', value: '0.001' },
                  { key: 'batch_size', value: '128' },
                ],
              },
            },
          },
        },
        'fraud-detector/3',
      );
      expect(patch.detailedDescription?.systemArchitecture).toContain('learning_rate=0.001');
      expect(patch.detailedDescription?.systemArchitecture).toContain('batch_size=128');
      expect(patch.detailedDescription?.systemArchitecture).toContain(
        's3://bucket/fraud-detector/3/artifacts',
      );
    });

    it('extracts metrics from run.data.metrics', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          registeredModel: null,
          modelVersion: null,
          run: {
            run: {
              data: {
                metrics: [
                  { key: 'accuracy', value: 0.92, step: 100 },
                  { key: 'f1', value: 0.91, step: 100 },
                ],
              },
            },
          },
        },
        'x/1',
      );
      const metrics = patch.performanceLimitations?.performanceMetrics ?? [];
      expect(metrics).toHaveLength(2);
      expect(metrics[0]).toMatchObject({
        name: 'accuracy',
        value: '0.92',
        rationale: 'step: 100',
      });
    });

    it('emits a changeLog entry from the model version', () => {
      const patch = connector.mapToAnnexIvPatch(
        {
          registeredModel: null,
          modelVersion: {
            model_version: {
              version: '3',
              current_stage: 'Production',
              last_updated_timestamp: 1717862400000,
              user_id: 'alice@example.com',
              description: 'Promoted from staging after 2-week canary.',
            },
          },
          run: null,
        },
        'fraud-detector/3',
      );
      expect(patch.changesMade?.changeLog).toHaveLength(1);
      const entry = patch.changesMade!.changeLog![0];
      expect(entry.version).toBe('3');
      expect(entry.approvedBy).toBe('alice@example.com');
      expect(entry.description).toContain('Promoted from staging');
    });

    it('returns an empty patch when MLflow has nothing useful', () => {
      const patch = connector.mapToAnnexIvPatch(
        { registeredModel: null, modelVersion: null, run: null },
        'x/1',
      );
      expect(patch).toEqual({});
    });
  });

  // ---------- fetchModelMetadata (HTTP + auth) ----------

  describe('fetchModelMetadata', () => {
    it('hits the right MLflow endpoints with the bearer token', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation((url) => {
        const u = String(url);
        if (u.includes('/registered-models/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ registered_model: { name: 'fraud-detector' } }),
          } as unknown as Response);
        }
        if (u.includes('/model-versions/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              model_version: {
                version: '3',
                run_id: 'run_xyz',
                source: 's3://artifacts',
                current_stage: 'Production',
                last_updated_timestamp: 1717862400000,
              },
            }),
          } as unknown as Response);
        }
        if (u.includes('/runs/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              run: {
                data: {
                  metrics: [{ key: 'auc', value: 0.95, step: 1 }],
                  params: [{ key: 'lr', value: '0.001' }],
                  tags: [],
                },
              },
            }),
          } as unknown as Response);
        }
        return Promise.reject(new Error(`unexpected url: ${u}`));
      });

      const result = await connector.fetchModelMetadata('fraud-detector/3', {
        serverUrl: 'https://mlflow.example.com/',
        bearerToken: 'tok_abc',
      });

      // Strips trailing slash from serverUrl
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(
          /https:\/\/mlflow\.example\.com\/api\/2\.0\/mlflow\/registered-models\/get/,
        ),
        expect.objectContaining({
          headers: expect.objectContaining({
            authorization: 'Bearer tok_abc',
          }),
        }),
      );
      // Run fetched because model_version has a run_id
      expect(fetchSpy).toHaveBeenCalledTimes(3);

      expect(result.source).toBe('mlflow');
      expect(result.patch.changesMade?.changeLog).toHaveLength(1);
      expect(result.patch.performanceLimitations?.performanceMetrics?.[0].name).toBe(
        'auc',
      );
    });

    it('skips the run fetch when model_version has no run_id', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation((url) => {
        const u = String(url);
        if (u.includes('/registered-models/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ registered_model: {} }),
          } as unknown as Response);
        }
        if (u.includes('/model-versions/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              model_version: { version: '3' },
            }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('should not reach runs/get'));
      });

      await connector.fetchModelMetadata('model/3', {
        serverUrl: 'https://mlflow.example.com',
      });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    it('maps 404 on either endpoint to a clear BadRequest', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => '',
      } as unknown as Response);

      await expect(
        connector.fetchModelMetadata('missing/3', {
          serverUrl: 'https://mlflow.example.com',
        }),
      ).rejects.toThrow(/not found/);
    });

    it('maps 401 to a "bearerToken" hint', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => '',
      } as unknown as Response);

      await expect(
        connector.fetchModelMetadata('private/3', {
          serverUrl: 'https://mlflow.example.com',
        }),
      ).rejects.toThrow(/bearerToken/);
    });

    it('continues sync even if the run fetch fails (best-effort)', async () => {
      jest.spyOn(global, 'fetch').mockImplementation((url) => {
        const u = String(url);
        if (u.includes('/registered-models/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ registered_model: { name: 'm' } }),
          } as unknown as Response);
        }
        if (u.includes('/model-versions/get')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              model_version: { version: '3', run_id: 'missing_run' },
            }),
          } as unknown as Response);
        }
        if (u.includes('/runs/get')) {
          return Promise.resolve({
            ok: false,
            status: 500,
            text: async () => 'boom',
          } as unknown as Response);
        }
        return Promise.reject(new Error(`unexpected url: ${u}`));
      });

      const result = await connector.fetchModelMetadata('model/3', {
        serverUrl: 'https://mlflow.example.com',
      });
      // Did not throw — patch still returned with what was available.
      expect(result.source).toBe('mlflow');
      expect(result.patch.performanceLimitations?.performanceMetrics).toBeUndefined();
    });
  });
});
