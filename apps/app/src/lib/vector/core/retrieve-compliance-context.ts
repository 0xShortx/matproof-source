import 'server-only';

import { embed } from 'ai';
import { vectorRouteFor } from './route';

/**
 * Retrieves authoritative regulation text from the global compliance knowledge
 * base for RAG-grounded generation. Feeding the real article text into the
 * generation prompt makes the model QUOTE ground truth instead of recalling it
 * from memory — fixing citation accuracy, requirement fidelity, and
 * completeness at the source (the proper fix behind verifyCitations).
 *
 * Returns a formatted markdown block ready to inject into a system prompt, or
 * '' if retrieval is unavailable / finds nothing (caller degrades gracefully
 * to ungrounded generation).
 *
 * Routed per organisation: the global KB is ingested into BOTH indexes, so a
 * confidential org queries the enclave-embedded copy and everyone else the
 * Mistral-embedded copy. Nothing goes to OpenAI.
 */
export async function retrieveComplianceContext(
  query: string,
  organizationId: string,
  opts?: { topK?: number; minScore?: number; framework?: string },
): Promise<string> {
  if (!query.trim()) return '';
  try {
    const route = await vectorRouteFor(organizationId);
    const vectorIndex = route.index;
    if (!vectorIndex) return '';
    const { embedding } = await embed({ model: route.embedding.model, value: query });
    // Optional framework filter sharpens precision when the framework is known
    // (KB metadata carries a lowercase `framework` key, e.g. gdpr/dora/euaiact).
    const fw = opts?.framework ? ` AND framework = "${opts.framework}"` : '';
    const results = await vectorIndex.query({
      vector: embedding,
      topK: opts?.topK ?? 8,
      includeMetadata: true,
      filter:
        `organizationId = "global" AND (sourceType = "dora_regulation" OR sourceType = "compliance_regulation")${fw}`,
    });
    const chunks = results
      .filter((r) => r.score >= (opts?.minScore ?? 0.35))
      .map((r) => {
        const m = (r.metadata ?? {}) as Record<string, string>;
        const heading = [m.documentName, m.articles].filter(Boolean).join(' — ');
        return `### ${heading || m.framework || 'Reference'}\n${m.content || ''}`;
      });
    return chunks.length ? chunks.join('\n\n') : '';
  } catch {
    return '';
  }
}
