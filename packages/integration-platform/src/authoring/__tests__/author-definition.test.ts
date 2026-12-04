import { describe, expect, it } from 'bun:test';
import {
  AuthoringError,
  authorDefinition,
  buildPrompt,
  extractJson,
  type GenerateFn,
  type VendorBrief,
} from '../author-definition';
import { conditionOperators, stepTypes } from '../dsl-guide';

const BRIEF: VendorBrief = {
  slug: 'acme-scanner',
  name: 'Acme Scanner',
  description: 'Proves that repositories are scanned for secrets',
  category: 'Security',
  docsUrl: 'https://docs.acme.test/api',
  baseUrl: 'https://api.acme.test/v1',
  authNotes: 'Bearer token in the Authorization header.',
  checkIntents: ['Every repository has secret scanning enabled'],
};

function validDefinition(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'acme-scanner',
    name: 'Acme Scanner',
    description: 'Proves that repositories are scanned for secrets',
    category: 'Security',
    logoUrl: 'https://img.logo.dev/acme.test',
    docsUrl: 'https://docs.acme.test/api',
    baseUrl: 'https://api.acme.test/v1',
    authConfig: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    capabilities: ['checks'],
    isActive: false,
    checks: [
      {
        checkSlug: 'secret_scanning',
        name: 'Secret scanning enabled',
        description: 'Every repository must scan pushes for committed secrets',
        defaultSeverity: 'high',
        definition: {
          steps: [
            { type: 'fetch', path: '/repos', as: 'repos', dataPath: 'data' },
            {
              type: 'forEach',
              collection: 'repos',
              itemAs: 'repo',
              resourceType: 'repository',
              resourceIdPath: 'repo.id',
              conditions: [{ field: 'repo.secretScanning', operator: 'truthy' }],
              onPass: {
                title: '{{repo.name}} scans for secrets',
                resourceType: 'repository',
                resourceId: '{{repo.id}}',
              },
              onFail: {
                title: '{{repo.name}} does not scan for secrets',
                resourceType: 'repository',
                resourceId: '{{repo.id}}',
                severity: 'high',
                remediation: 'Enable secret scanning in the repository settings.',
              },
            },
          ],
        },
      },
    ],
    ...overrides,
  };
}

/** A generate function that returns each supplied answer in turn. */
function scripted(...answers: string[]): GenerateFn & { calls: Array<{ prompt: string }> } {
  const calls: Array<{ prompt: string }> = [];
  const fn = (async ({ prompt }: { prompt: string }) => {
    calls.push({ prompt });
    const answer = answers.shift();
    if (answer === undefined) throw new Error('generate called more times than scripted');
    return answer;
  }) as unknown as GenerateFn & { calls: Array<{ prompt: string }> };
  fn.calls = calls;
  return fn;
}

describe('buildPrompt', () => {
  it('lists the step types and operators the interpreter really has', () => {
    const prompt = buildPrompt(BRIEF);

    for (const step of stepTypes().filter((s) => s !== 'code')) {
      expect(prompt).toContain(step);
    }
    for (const operator of conditionOperators()) {
      expect(prompt).toContain(operator);
    }
  });

  it('tells the model not to use the unsandboxed code step', () => {
    expect(buildPrompt(BRIEF)).toContain('Do not use the "code" step');
  });

  it('carries the brief: slug, base URL, auth and one line per claim', () => {
    const prompt = buildPrompt({ ...BRIEF, checkIntents: ['Claim one', 'Claim two'] });

    expect(prompt).toContain('acme-scanner');
    expect(prompt).toContain('https://api.acme.test/v1');
    expect(prompt).toContain('Bearer token in the Authorization header.');
    expect(prompt).toContain('1. Claim one');
    expect(prompt).toContain('2. Claim two');
  });

  it('says to leave a check out rather than guess when the notes are silent', () => {
    expect(buildPrompt(BRIEF)).toContain('None supplied');
  });
});

describe('extractJson', () => {
  it('reads a bare object', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('reads an object the model wrapped in a markdown fence', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('```\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('throws on prose', () => {
    expect(() => extractJson('Here is your definition!')).toThrow();
  });
});

describe('authorDefinition', () => {
  it('returns the definition when the first answer is valid', async () => {
    const generate = scripted(JSON.stringify(validDefinition()));

    const result = await authorDefinition(BRIEF, generate);

    expect(result.attempts).toBe(1);
    expect(result.repairedErrors).toEqual([]);
    expect(result.definition.checks[0]!.checkSlug).toBe('secret_scanning');
  });

  it('feeds the real schema errors back and accepts the repair', async () => {
    const broken = validDefinition({ category: 'Nonsense' });
    const generate = scripted(JSON.stringify(broken), JSON.stringify(validDefinition()));

    const result = await authorDefinition(BRIEF, generate);

    expect(result.attempts).toBe(2);
    expect(result.repairedErrors.length).toBe(1);

    const repairPrompt = generate.calls[1]!.prompt;
    expect(repairPrompt).toContain('failed schema validation');
    // The second prompt must carry the actual error, not a generic retry.
    expect(repairPrompt.toLowerCase()).toContain('category');
    expect(repairPrompt).toContain('Nonsense');
  });

  it('recovers when the model answers with prose instead of JSON', async () => {
    const generate = scripted('Sure! Here you go.', JSON.stringify(validDefinition()));

    const result = await authorDefinition(BRIEF, generate);

    expect(result.attempts).toBe(2);
    expect(generate.calls[1]!.prompt).toContain('Response was not JSON');
  });

  it('gives up after maxAttempts instead of looping', async () => {
    const broken = JSON.stringify(validDefinition({ category: 'Nonsense' }));
    const generate = scripted(broken, broken);

    await expect(authorDefinition(BRIEF, generate, { maxAttempts: 2 })).rejects.toThrow(
      AuthoringError,
    );
    expect(generate.calls.length).toBe(2);
  });

  it('reports the last errors on the thrown AuthoringError', async () => {
    const broken = JSON.stringify(validDefinition({ category: 'Nonsense' }));

    try {
      await authorDefinition(BRIEF, scripted(broken), { maxAttempts: 1 });
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthoringError);
      expect((error as AuthoringError).attempts).toBe(1);
      expect((error as AuthoringError).lastErrors.length).toBeGreaterThan(0);
    }
  });

  it('forces the slug back to the brief, so a renamed answer cannot create a second integration', async () => {
    const renamed = validDefinition({ slug: 'something-else' });
    const generate = scripted(JSON.stringify(renamed));

    const result = await authorDefinition(BRIEF, generate);

    expect(result.definition.slug).toBe('acme-scanner');
  });

  it('forces isActive to false even when the model sets it true', async () => {
    const eager = validDefinition({ isActive: true });
    const generate = scripted(JSON.stringify(eager));

    const result = await authorDefinition(BRIEF, generate);

    expect(result.definition.isActive).toBe(false);
  });
});
