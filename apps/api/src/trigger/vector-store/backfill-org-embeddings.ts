import { db } from '@matproof/db';
import { logger, task } from '@trigger.dev/sdk';
import { deleteOrganizationEmbeddings, forgetVectorRoute, syncOrganizationEmbeddings } from '../../vector-store/lib';
import type { EmbeddingIndexKey } from '@matproof/ai';

/**
 * One-off backfill: re-embed every organisation's per-org data (policies,
 * contexts, manual answers) into the CURRENT Upstash Vector index.
 *
 * WHY: the embedding migration (OpenAI text-embedding-3-small 1536 →
 * Privatemode qwen3 2560) created a NEW index. The global compliance KB was
 * re-ingested, but each org's OWN vectors still live in the old 1536 index —
 * so per-org RAG (questionnaire-answering from their knowledge base, SoA from
 * their policies) returns nothing on the new index until re-synced. Run this
 * once after the index cutover, on staging then prod.
 *
 * Throttled: Privatemode free tier = 20 embedding req/min, and each org sync
 * embeds many chunks, so orgs are processed sequentially with a delay.
 *
 * Trigger: `trigger.dev` dashboard → run `backfill-org-embeddings` (no payload),
 * or invoke via the API.
 */
export const backfillOrgEmbeddingsTask = task({
  id: 'backfill-org-embeddings',
  maxDuration: 1000 * 60 * 60, // up to 1h — many orgs × many chunks
  // The first prod run on the default machine died after 10 min with
  // TASK_PROCESS_OOM_KILLED (2026-09-09): findAllOrganizationEmbeddings runs
  // several query strategies per source and keeps every result in memory,
  // and a full-tenant backfill walks all of them in one process.
  machine: 'large-1x',
  run: async (
    payload: {
      delayMsBetweenOrgs?: number;
      onlyOrgId?: string;
      /**
       * When an org moved between indexes (Confidential AI Mode switched on or
       * off), purge its vectors from the index it LEFT before re-embedding into
       * the one it now uses. Never purges the current index.
       */
      purgeFromIndex?: EmbeddingIndexKey;
    } = {},
  ) => {
    const delay = payload.delayMsBetweenOrgs ?? 8000;
    const orgs = payload.onlyOrgId
      ? [{ id: payload.onlyOrgId }]
      : await db.organization.findMany({ select: { id: true } });

    logger.info('Backfill start', { orgCount: orgs.length, delayMsBetweenOrgs: delay });
    let ok = 0;
    const failed: string[] = [];

    for (const [i, org] of orgs.entries()) {
      try {
        forgetVectorRoute(org.id);
        if (payload.purgeFromIndex) {
          await deleteOrganizationEmbeddings(org.id, payload.purgeFromIndex);
        }
        await syncOrganizationEmbeddings(org.id);
        ok++;
        logger.info(`Backfilled ${i + 1}/${orgs.length}`, { organizationId: org.id });
      } catch (e) {
        failed.push(org.id);
        logger.error('Backfill failed for org', { organizationId: org.id, error: String(e) });
      }
      if (delay && i < orgs.length - 1) {
        await new Promise((r) => setTimeout(r, delay));
      }
    }

    logger.info('Backfill complete', { ok, failed: failed.length });
    return { total: orgs.length, ok, failed };
  },
});
