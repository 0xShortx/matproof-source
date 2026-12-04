import { describe, expect, test } from 'bun:test';

type Mod = typeof import('./index');
async function load(env: Record<string, string | undefined>): Promise<Mod> {
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return (await import(`./index.ts?${Math.random()}`)) as Mod;
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('embeddingRoute — nothing goes to OpenAI', () => {
  test('standard org → mistral-embed, 1024 dims, eu index', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k', PRIVATEMODE_API_KEY: undefined });
    const r = ai.embeddingRoute({ confidential: false, provider: 'standard' });
    expect(r.index).toBe('eu');
    expect(r.dimensions).toBe(1024);
    expect(String((r.model as any).provider)).toContain('mistral');
    expect(String((r.model as any).modelId)).toBe('mistral-embed');
  });

  test('mistral org → same eu route as standard (one index for both)', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k', PRIVATEMODE_API_KEY: undefined });
    const r = ai.embeddingRoute({ confidential: false, provider: 'mistral' });
    expect(r.index).toBe('eu');
    expect(r.dimensions).toBe(1024);
  });

  test('confidential org → enclave qwen3, 2560 dims, confidential index; provider choice ignored', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k', PRIVATEMODE_API_KEY: 'real' });
    const r = ai.embeddingRoute({ confidential: true, provider: 'mistral' });
    expect(r.index).toBe('confidential');
    expect(r.dimensions).toBe(2560);
    expect(String((r.model as any).modelId)).toBe(ai.MODELS.embedding);
    expect(String((r.model as any).provider)).not.toContain('mistral');
  });

  test('confidential org without the enclave fails closed in production-like config', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k', PRIVATEMODE_API_KEY: undefined, ALLOW_CONFIDENTIAL_FALLBACK: undefined });
    expect(() => ai.embeddingRoute({ confidential: true, provider: 'standard' })).toThrow(
      ai.ConfidentialInferenceUnavailableError,
    );
  });

  test('standard org without MISTRAL_API_KEY fails closed — no silent OpenAI fallback', async () => {
    const ai = await load({ MISTRAL_API_KEY: undefined, PRIVATEMODE_API_KEY: undefined });
    expect(() => ai.embeddingRoute({ confidential: false, provider: 'standard' })).toThrow(
      ai.MistralInferenceUnavailableError,
    );
  });

  test('no OpenAI embedding export survives', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k' });
    expect((ai as any).embeddingModel).toBeUndefined();
    expect((ai as any).EMBEDDING_DIMENSIONS).toBeUndefined();
  });
});
