import 'server-only';

import { embeddingRoute, type AiRouting, type EmbeddingRoute } from '@matproof/ai';
import { resolveAiRouting } from '@matproof/db';
import { db } from '@db/server';
import type { Index } from '@upstash/vector';
import { getVectorIndex } from './client';

/**
 * Everything one vector operation needs, resolved ONCE per organisation:
 * the org's AI routing, the embedding model that matches its index, and the
 * index itself. Query and write for an org go through the same route.
 *
 * Cached for 60 s per org: a sync embeds hundreds of chunks and must not hit
 * the database for every one. The cache is process-local and short, so an
 * entitlement change is picked up within a minute.
 */
export interface VectorRoute {
  routing: AiRouting;
  embedding: EmbeddingRoute;
  /** null when the index for this route is not configured. */
  index: Index | null;
}

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: VectorRoute }>();

export async function vectorRouteFor(organizationId: string): Promise<VectorRoute> {
  const hit = cache.get(organizationId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const routing = await resolveAiRouting(db, organizationId);
  const value = routeFromRouting(routing);
  cache.set(organizationId, { at: Date.now(), value });
  return value;
}

/** Build a route from an already-resolved routing (ingest, tests). */
export function routeFromRouting(routing: AiRouting): VectorRoute {
  const embedding = embeddingRoute(routing);
  return { routing, embedding, index: getVectorIndex(embedding.index) };
}

/** Drop the cached route for an org (after an entitlement or provider change). */
export function forgetVectorRoute(organizationId: string): void {
  cache.delete(organizationId);
}
