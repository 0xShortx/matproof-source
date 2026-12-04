import type { EmbeddingIndexKey } from '@matproof/ai';
import { Index } from '@upstash/vector';
import { logger } from '../../logger';

/**
 * Two Upstash Vector indexes, one per embedding model, because an index has a
 * fixed dimension:
 *
 *  - `eu`           → mistral-embed (1024) — standard and Mistral orgs.
 *  - `confidential` → qwen3-embedding-4b in the Privatemode enclave (2560).
 *
 * Which one an organisation uses is decided by `vectorRouteFor(orgId)` in
 * ./route.ts. Never pick an index by hand: writing with one model and
 * querying with the other returns nothing.
 */
function makeIndex(url: string | undefined, token: string | undefined, key: EmbeddingIndexKey) {
  if (!url || !token) {
    logger.warn(`Upstash Vector "${key}" index not configured; vector search on that route is disabled.`);
    return null;
  }
  return new Index({ url, token });
}

const indexes: Record<EmbeddingIndexKey, Index | null> = {
  eu: makeIndex(process.env.UPSTASH_VECTOR_REST_URL, process.env.UPSTASH_VECTOR_REST_TOKEN, 'eu'),
  confidential: makeIndex(
    process.env.UPSTASH_VECTOR_CONFIDENTIAL_REST_URL,
    process.env.UPSTASH_VECTOR_CONFIDENTIAL_REST_TOKEN,
    'confidential',
  ),
};

export function getVectorIndex(key: EmbeddingIndexKey): Index | null {
  return indexes[key];
}
