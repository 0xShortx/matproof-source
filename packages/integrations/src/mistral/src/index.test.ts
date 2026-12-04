import { afterEach, describe, expect, test } from 'bun:test';
import {
  agentToolTypes,
  canonicalModels,
  fetch as mistralFetch,
  isFineTuned,
  listAgents,
  summarizeModels,
  type MistralAgent,
  type MistralModel,
} from './index';

const base = (id: string, extra: Partial<MistralModel> = {}): MistralModel => ({
  id,
  object: 'model',
  created: 1_750_000_000,
  owned_by: 'mistralai',
  type: 'base',
  archived: false,
  capabilities: { completion_chat: true, function_calling: true },
  ...extra,
});

const SAMPLE: MistralModel[] = [
  base('mistral-medium-latest', { name: 'Mistral Medium 3.5', max_context_length: 262144 }),
  base('mistral-small-latest', { name: 'Mistral Small 4' }),
  base('open-mistral-7b', { archived: true }),
  {
    id: 'ft:mistral-small-latest:acme:kyc:1a2b3c',
    object: 'model',
    owned_by: 'acme',
    type: 'fine-tuned',
    job: 'job_123',
    root: 'mistral-small-latest',
    archived: false,
  },
];

const realFetch = globalThis.fetch;

const AGENTS: MistralAgent[] = [
  {
    id: 'ag_1',
    object: 'agent',
    name: 'KYC reviewer',
    description: 'Screens onboarding documents',
    model: 'mistral-medium-latest',
    tools: [
      { type: 'web_search' },
      { type: 'function', function: { name: 'lookup' } },
      { type: 'function' },
    ],
    version: 3,
    deployment_chat: true,
  },
  { id: 'ag_2', object: 'agent', name: 'Helpdesk', model: 'mistral-small-latest', tools: [] },
];

/**
 * Route by URL: /v1/models and /v1/agents get their own status + body.
 * `agents` = undefined → the agents endpoint answers 404 (beta not enabled).
 */
function mockFetch(status: number, body: unknown, agents?: { status: number; body: unknown }) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const r = url.includes('/v1/agents')
      ? (agents ?? { status: 404, body: { detail: 'Not Found' } })
      : { status, body };
    return new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body), {
      status: r.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('summarizeModels', () => {
  test('counts base, fine-tuned and archived', () => {
    expect(summarizeModels(SAMPLE)).toEqual({
      total: 4,
      canonical: 4,
      base: 3,
      fineTuned: 1,
      archived: 1,
    });
  });

  test('empty list', () => {
    expect(summarizeModels([])).toEqual({
      total: 0,
      canonical: 0,
      base: 0,
      fineTuned: 0,
      archived: 0,
    });
  });
});

describe('isFineTuned', () => {
  test('type field wins', () => {
    expect(isFineTuned({ id: 'x', type: 'fine-tuned' })).toBe(true);
    expect(isFineTuned({ id: 'x', type: 'base' })).toBe(false);
  });
  test('job field alone marks a fine-tuned model', () => {
    expect(isFineTuned({ id: 'x', job: 'job_1' })).toBe(true);
  });
});

describe('fetch()', () => {
  test('200 with a fine-tuned model → availability + inventory + fine-tuned findings', async () => {
    mockFetch(200, { object: 'list', data: SAMPLE });
    const findings = await mistralFetch({ api_key: 'k' });
    expect(findings.map((f) => f.title)).toEqual([
      'Mistral API availability',
      'Mistral model inventory',
      'Mistral fine-tuned models',
    ]);
    expect(findings[0]?.status).toBe('PASSED');
    expect(findings[1]?.resultDetails.summary).toEqual({
      total: 4,
      canonical: 4,
      base: 3,
      fineTuned: 1,
      archived: 1,
    });
    expect(findings[2]?.resultDetails.models).toEqual([
      {
        id: 'ft:mistral-small-latest:acme:kyc:1a2b3c',
        root: 'mistral-small-latest',
        job: 'job_123',
        archived: false,
        created: null,
      },
    ]);
  });

  test('200 without fine-tuned models → no fine-tuned finding (never claim from nothing)', async () => {
    mockFetch(200, { object: 'list', data: SAMPLE.slice(0, 2) });
    const findings = await mistralFetch({ api_key: 'k' });
    expect(findings).toHaveLength(2);
    expect(findings[0]?.resultDetails.modelCount).toBe(2);
  });

  test('401 → single FAILED finding with the status in the message', async () => {
    mockFetch(401, { message: 'Unauthorized' });
    const findings = await mistralFetch({ api_key: 'bad' });
    expect(findings).toHaveLength(1);
    expect(findings[0]?.status).toBe('FAILED');
    expect(findings[0]?.severity).toBe('HIGH');
    expect(findings[0]?.description).toContain('401');
  });

  test('malformed body → treated as empty list, still PASSED', async () => {
    mockFetch(200, { object: 'list' });
    const findings = await mistralFetch({ api_key: 'k' });
    expect(findings[0]?.status).toBe('PASSED');
    expect(findings[0]?.resultDetails.modelCount).toBe(0);
  });
});

describe('agents', () => {
  test('agentToolTypes deduplicates and sorts', () => {
    expect(agentToolTypes(AGENTS[0]!)).toEqual(['function', 'web_search']);
    expect(agentToolTypes(AGENTS[1]!)).toEqual([]);
  });

  test('listAgents accepts a bare array and stops on a short page', async () => {
    mockFetch(200, { data: [] }, { status: 200, body: AGENTS });
    const agents = await listAgents({ api_key: 'k' });
    expect(agents.map((a) => a.id)).toEqual(['ag_1', 'ag_2']);
  });

  test('listAgents accepts an object with data', async () => {
    mockFetch(200, { data: [] }, { status: 200, body: { data: AGENTS.slice(0, 1) } });
    expect((await listAgents({ api_key: 'k' })).length).toBe(1);
  });

  test('listAgents throws on non-2xx', async () => {
    mockFetch(200, { data: [] });
    await expect(listAgents({ api_key: 'k' })).rejects.toThrow('404');
  });

  test('fetch() adds an agents finding only when agents exist', async () => {
    mockFetch(200, { object: 'list', data: SAMPLE.slice(0, 2) }, { status: 200, body: AGENTS });
    const findings = await mistralFetch({ api_key: 'k' });
    expect(findings.map((f) => f.title)).toEqual([
      'Mistral API availability',
      'Mistral model inventory',
      'Mistral agents inventory',
    ]);
    expect(findings[2]?.resultDetails.agents[0]).toMatchObject({
      id: 'ag_1',
      name: 'KYC reviewer',
      model: 'mistral-medium-latest',
      tools: ['function', 'web_search'],
      version: 3,
      deployment_chat: true,
    });
  });

  test('fetch() without an agents endpoint (404) has no agents finding', async () => {
    mockFetch(200, { object: 'list', data: SAMPLE.slice(0, 2) });
    const findings = await mistralFetch({ api_key: 'k' });
    expect(findings.map((f) => f.title)).toEqual([
      'Mistral API availability',
      'Mistral model inventory',
    ]);
  });
});

describe('canonicalModels', () => {
  // Shape observed live on 2026-09-08: aliases are separate rows sharing `name`.
  const LIVE: MistralModel[] = [
    base('codestral-latest', { name: 'codestral-2508' }),
    base('mistral-code-latest', { name: 'codestral-2508' }),
    base('codestral-2508', { name: 'codestral-2508', description: 'Official codestral-2508' }),
    base('mistral-large-latest', { name: 'mistral-large-2512' }),
    base('mistral-large-2512', { name: 'mistral-large-2512' }),
    base('ft:x:y', { name: undefined, type: 'fine-tuned', job: 'j' }),
  ];

  test('collapses aliases onto the canonical name, canonical id first', () => {
    const c = canonicalModels(LIVE);
    expect(c.map((x) => x.id)).toEqual(['codestral-2508', 'mistral-large-2512', 'ft:x:y']);
    expect(c[0]?.ids).toEqual(['codestral-2508', 'codestral-latest', 'mistral-code-latest']);
    expect(c[0]?.model.description).toBe('Official codestral-2508');
    expect(c[1]?.ids).toEqual(['mistral-large-2512', 'mistral-large-latest']);
    expect(c[2]?.ids).toEqual(['ft:x:y']);
  });

  test('a model without name stands alone', () => {
    expect(canonicalModels([{ id: 'solo' }])).toEqual([
      { id: 'solo', ids: ['solo'], model: { id: 'solo' } },
    ]);
  });
});
