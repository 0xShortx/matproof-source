/**
 * Routing precedence: confidential > mistral > standard, and fail-closed when
 * the chosen provider is not configured. Module-level env is read at import,
 * so each scenario imports a fresh copy via a cache-busting query string.
 */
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

const idOf = (m: any) => ({ provider: String(m.provider), modelId: String(m.modelId) });

describe('@matproof/ai routing', () => {
  test('standard org → OpenAI for fast/balanced, Anthropic for frontier/prose', async () => {
    const ai = await load({
      MISTRAL_API_KEY: 'k',
      PRIVATEMODE_API_KEY: undefined,
      OPENAI_API_KEY: 'x',
      ANTHROPIC_API_KEY: 'x',
    });
    const r = { confidential: false, provider: 'standard' } as const;
    expect(idOf(ai.model('fast', r)).provider).toContain('openai');
    expect(idOf(ai.model('balanced', r)).provider).toContain('openai');
    expect(idOf(ai.model('frontier', r)).provider).toContain('anthropic');
    expect(idOf(ai.proseModel(r)).provider).toContain('anthropic');
    expect(idOf(ai.frontierStructured(r)).provider).toContain('anthropic');
  });

  test('mistral org → Mistral for every chat role, small for fast/balanced, medium for frontier/prose', async () => {
    const ai = await load({
      MISTRAL_API_KEY: 'k',
      PRIVATEMODE_API_KEY: undefined,
      OPENAI_API_KEY: 'x',
      ANTHROPIC_API_KEY: 'x',
    });
    const r = { confidential: false, provider: 'mistral' } as const;
    expect(idOf(ai.model('fast', r))).toEqual({
      provider: 'mistral.chat',
      modelId: 'mistral-small-latest',
    });
    expect(idOf(ai.model('balanced', r))).toEqual({
      provider: 'mistral.chat',
      modelId: 'mistral-small-latest',
    });
    expect(idOf(ai.model('frontier', r))).toEqual({
      provider: 'mistral.chat',
      modelId: 'mistral-medium-latest',
    });
    expect(idOf(ai.proseModel(r))).toEqual({
      provider: 'mistral.chat',
      modelId: 'mistral-medium-latest',
    });
    expect(idOf(ai.frontierStructured(r))).toEqual({
      provider: 'mistral.chat',
      modelId: 'mistral-medium-latest',
    });
  });

  test('confidential wins over the provider choice', async () => {
    const ai = await load({
      MISTRAL_API_KEY: 'k',
      PRIVATEMODE_API_KEY: 'real-key',
      OPENAI_API_KEY: 'x',
      ANTHROPIC_API_KEY: 'x',
    });
    const r = { confidential: true, provider: 'mistral' } as const;
    expect(idOf(ai.model('frontier', r)).modelId).toBe(ai.MODELS.frontier);
    expect(idOf(ai.model('frontier', r)).provider).not.toContain('mistral');
    expect(idOf(ai.proseModel(r)).modelId).toBe(ai.MODELS.frontier);
  });

  test('mistral org without MISTRAL_API_KEY fails closed, never falls back to a US provider', async () => {
    const ai = await load({
      MISTRAL_API_KEY: undefined,
      PRIVATEMODE_API_KEY: undefined,
      OPENAI_API_KEY: 'x',
      ANTHROPIC_API_KEY: 'x',
    });
    expect(ai.MISTRAL_AVAILABLE).toBe(false);
    const r = { confidential: false, provider: 'mistral' } as const;
    expect(() => ai.model('fast', r)).toThrow(ai.MistralInferenceUnavailableError);
    expect(() => ai.proseModel(r)).toThrow('MISTRAL_API_KEY');
    expect(() => ai.frontierStructured(r)).toThrow('EU residency');
    // …and a standard org is untouched by the missing key.
    expect(() => ai.model('fast', { confidential: false, provider: 'standard' })).not.toThrow();
  });

  test('STANDARD_ROUTING is the explicit no-org decision', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k', OPENAI_API_KEY: 'x', ANTHROPIC_API_KEY: 'x' });
    expect(ai.STANDARD_ROUTING).toEqual({ confidential: false, provider: 'standard' });
    expect(Object.isFrozen(ai.STANDARD_ROUTING)).toBe(true);
  });

  test('mistral middleware injects strict json-schema options and keeps other provider options', async () => {
    const ai = await load({ MISTRAL_API_KEY: 'k', OPENAI_API_KEY: 'x', ANTHROPIC_API_KEY: 'x' });
    const out = await ai.mistralStrictMiddleware.transformParams({
      params: {
        prompt: [],
        providerOptions: { mistral: { safePrompt: true }, anthropic: { x: 1 } },
      },
    } as any);
    expect(out.providerOptions).toEqual({
      anthropic: { x: 1 },
      mistral: { safePrompt: true, structuredOutputs: true, strictJsonSchema: true },
    });
    const m: any = ai.model('fast', { confidential: false, provider: 'mistral' });
    expect(typeof m.doGenerate).toBe('function');
  });
});
