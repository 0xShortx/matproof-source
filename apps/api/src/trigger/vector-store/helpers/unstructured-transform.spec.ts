import { parseWithUnstructuredTransform } from './unstructured-transform';
import parse202 from './__fixtures__/unstructured-parse-202.json';
import parse200 from './__fixtures__/unstructured-parse-200.json';
import jobCompleted from './__fixtures__/unstructured-job-completed.json';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const base = { apiKey: 'test-key', fileBuffer: Buffer.from('%PDF-1.4 test'), sleep: async () => {} };

describe('parseWithUnstructuredTransform (real response fixtures)', () => {
  it('queues with Prefer: wait=0, polls the job and returns the markdown', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const processing = { ...jobCompleted, status: 'processing', result: null };
    const responses = [json(202, parse202), json(200, processing), json(200, jobCompleted)];
    const fetchImpl = async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return responses.shift()!;
    };

    const r = await parseWithUnstructuredTransform({ ...base, fetchImpl });

    expect(r).toEqual({
      ok: true,
      markdown: '# Matproof Unstructured probe: access control policy test.',
      jobId: parse202.id,
      warnings: [],
    });
    expect(calls[0].url).toBe('https://transform.unstructured.io/api/v2/parse');
    expect(calls[0].init?.method).toBe('POST');
    expect((calls[0].init?.headers as Record<string, string>)['unstructured-api-key']).toBe('test-key');
    expect((calls[0].init?.headers as Record<string, string>).Prefer).toBe('wait=0');
    const form = calls[0].init?.body as FormData;
    expect(form.get('output')).toBe('markdown');
    expect(form.get('input')).toBeInstanceOf(Blob);
    // no trailing slash: /jobs/ answers 307 on the real API
    expect(calls[1].url).toBe(`https://transform.unstructured.io/api/v2/jobs/${parse202.id}?output=markdown`);
    expect(calls).toHaveLength(3);
  });

  it('accepts a synchronous 200 result without polling', async () => {
    let n = 0;
    const r = await parseWithUnstructuredTransform({
      ...base,
      fetchImpl: async () => (n++, json(200, parse200)),
    });
    expect(r.ok && r.markdown).toBe(parse200.markdown);
    expect(n).toBe(1);
  });

  it('reports a failed job with its error code', async () => {
    const failed = { ...jobCompleted, status: 'failed', result: null, error: { code: 'document_encrypted', message: 'PDF is encrypted' } };
    const responses = [json(202, parse202), json(200, failed)];
    const r = await parseWithUnstructuredTransform({ ...base, fetchImpl: async () => responses.shift()! });
    expect(r).toMatchObject({ ok: false, jobId: parse202.id });
    expect(!r.ok && r.reason).toContain('document_encrypted');
  });

  it('returns the HTTP status when the key is rejected', async () => {
    const r = await parseWithUnstructuredTransform({
      ...base,
      fetchImpl: async () => json(401, { code: 'unauthorized', message: 'The credential could not be verified.' }),
    });
    expect(r).toMatchObject({ ok: false, status: 401 });
  });

  it('keeps polling through 503 and gives up at the timeout', async () => {
    let t = 0;
    const realNow = Date.now;
    Date.now = () => t;
    try {
      const responses: Response[] = [json(202, parse202)];
      const r = await parseWithUnstructuredTransform({
        ...base,
        timeoutMs: 10_000,
        pollIntervalMs: 3000,
        sleep: async (ms) => { t += ms; },
        fetchImpl: async () => responses.shift() ?? new Response('busy', { status: 503 }),
      });
      expect(r).toMatchObject({ ok: false, reason: 'timed out after 10000 ms' });
    } finally {
      Date.now = realNow;
    }
  });
});
