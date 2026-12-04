/**
 * Unstructured Transform API v2 client (https://transform.unstructured.io).
 *
 * Flow (shapes captured from real responses on 2026-12-04, see
 * __fixtures__/unstructured-*.json):
 *   POST /api/v2/parse  (multipart: input=<file>, output=markdown)
 *        + header `Prefer: wait=0` -> 202 { id, status: 'queued', poll_url }
 *   GET  /api/v2/jobs/{id}?output=markdown -> { status, error, result: { markdown } }
 *        status: queued | processing | completed | completed_with_warnings | failed | cancelled
 *
 * The legacy endpoint (api.unstructuredapp.io/general/v0/general) does not
 * accept Transform keys, so the old client was replaced, not extended.
 */

export const UNSTRUCTURED_TRANSFORM_BASE_URL = 'https://transform.unstructured.io/api/v2';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface TransformParseOptions {
  apiKey: string;
  fileBuffer: Buffer;
  filename?: string;
  mimeType?: string;
  baseUrl?: string;
  /** Time between polls. */
  pollIntervalMs?: number;
  /** Give up after this long and let the caller fall back. */
  timeoutMs?: number;
  fetchImpl?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
}

export type TransformParseResult =
  | { ok: true; markdown: string; jobId: string; warnings: unknown[] }
  | { ok: false; reason: string; status?: number; jobId?: string };

const DONE_OK = new Set(['completed', 'completed_with_warnings']);
const DONE_FAIL = new Set(['failed', 'cancelled']);

export async function parseWithUnstructuredTransform(
  opts: TransformParseOptions,
): Promise<TransformParseResult> {
  const {
    apiKey,
    fileBuffer,
    filename = 'document.pdf',
    mimeType = 'application/pdf',
    baseUrl = UNSTRUCTURED_TRANSFORM_BASE_URL,
    pollIntervalMs = 3000,
    timeoutMs = 5 * 60 * 1000,
    fetchImpl = fetch,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  } = opts;

  const headers = { accept: 'application/json', 'unstructured-api-key': apiKey };

  const form = new FormData();
  form.append('input', new Blob([new Uint8Array(fileBuffer)], { type: mimeType }), filename);
  form.append('output', 'markdown');

  const create = await fetchImpl(`${baseUrl}/parse`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'wait=0' },
    body: form,
  });

  // 200 = finished synchronously (server ignored Prefer), 202 = queued.
  if (create.status !== 200 && create.status !== 202) {
    const body = await create.text().catch(() => '');
    return { ok: false, reason: `parse request failed: ${body.slice(0, 300)}`, status: create.status };
  }

  const created = (await create.json()) as {
    id?: string;
    status?: string;
    markdown?: string | null;
    warnings?: unknown[];
  };

  if (created.status && DONE_OK.has(created.status) && typeof created.markdown === 'string') {
    return { ok: true, markdown: created.markdown, jobId: created.id ?? '', warnings: created.warnings ?? [] };
  }
  if (!created.id) return { ok: false, reason: 'parse response had no job id' };

  const jobId = created.id;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await sleep(pollIntervalMs);
    const res = await fetchImpl(`${baseUrl}/jobs/${encodeURIComponent(jobId)}?output=markdown`, {
      headers,
    });
    if (res.status === 503 || res.status === 429) continue; // transient, keep polling
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return { ok: false, reason: `job poll failed: ${body.slice(0, 300)}`, status: res.status, jobId };
    }
    const job = (await res.json()) as {
      status?: string;
      error?: { code?: string; message?: string } | null;
      result?: { markdown?: string | null; warnings?: unknown[] } | null;
    };
    if (job.status && DONE_OK.has(job.status)) {
      const markdown = job.result?.markdown;
      if (typeof markdown !== 'string') return { ok: false, reason: 'job completed without markdown', jobId };
      return { ok: true, markdown, jobId, warnings: job.result?.warnings ?? [] };
    }
    if (job.status && DONE_FAIL.has(job.status)) {
      return {
        ok: false,
        reason: `job ${job.status}: ${job.error?.code ?? ''} ${job.error?.message ?? ''}`.trim(),
        jobId,
      };
    }
  }
  return { ok: false, reason: `timed out after ${timeoutMs} ms`, jobId };
}
