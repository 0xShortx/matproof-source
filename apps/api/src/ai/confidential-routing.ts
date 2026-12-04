import {
  db,
  resolveAiRouting as resolveFromDb,
  type AiRouting,
} from '@matproof/db';

/**
 * Where should this organization's AI calls run?
 *
 *  - Confidential AI Mode (`confidential-inference` entitlement): the attested
 *    EU enclave. Wins over everything.
 *  - Otherwise the provider the customer picked in Settings → AI assistant:
 *    `standard` (OpenAI + Anthropic) or `mistral` (Mistral, Paris).
 *
 * This exists so no call-site has to remember the module key, the org column
 * or the DB lookup. If you are passing an org id and a model role in the same
 * function, you want this. Pass the whole `AiRouting` object down; both fields
 * are required by `@matproof/ai`, so a helper that drops one fails to compile.
 *
 * Fails CLOSED in the sense that matters: an unreachable database throws
 * rather than quietly returning the standard route, because "we could not
 * check" must never be silently treated as "this org did not pay for
 * confidentiality" or "did not choose EU residency". The separate
 * provider-unavailable cases are handled inside packages/ai, which throw
 * rather than fall back.
 */
export async function resolveAiRouting(
  organizationId: string,
): Promise<AiRouting> {
  return resolveFromDb(db, organizationId);
}

/** @deprecated Use resolveAiRouting(); this drops the provider choice. */
export async function resolveConfidential(
  organizationId: string,
): Promise<boolean> {
  return (await resolveAiRouting(organizationId)).confidential;
}
