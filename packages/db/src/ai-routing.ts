import type { Db } from './entitlements';
import { hasModule } from './entitlements';

/**
 * Where an organisation's AI inference runs. Resolved ONCE per request/task
 * from the database and passed explicitly to every `@matproof/ai` call.
 *
 *  - `confidential: true`  → Privatemode enclave, regardless of `provider`.
 *  - `provider: 'mistral'` → Mistral La Plateforme (EU) for the standard path.
 *  - `provider: 'standard'` → OpenAI + Anthropic (the base product).
 *
 * `provider` is REQUIRED on purpose, like `confidential`: a customer who picked
 * Mistral for EU data residency must not be routed to a US provider because a
 * helper three calls down forgot to pass it along. The compiler enforces it.
 */
export type AiProviderChoice = 'standard' | 'mistral';

export interface AiRouting {
  confidential: boolean;
  provider: AiProviderChoice;
}

/** For call-sites with NO organisation in scope. A decision on the record. */
export const STANDARD_ROUTING: AiRouting = Object.freeze({
  confidential: false,
  provider: 'standard',
}) as AiRouting;

/**
 * Fails CLOSED like hasModule(): an unreachable database throws rather than
 * quietly returning the standard route, because "we could not check" must
 * never be treated as "this org did not choose EU residency".
 */
export async function resolveAiRouting(db: Db, organizationId: string): Promise<AiRouting> {
  const [confidential, org] = await Promise.all([
    hasModule(db, organizationId, 'confidential-inference'),
    db.organization.findUnique({
      where: { id: organizationId },
      select: { aiProvider: true },
    }),
  ]);
  return {
    confidential,
    provider: org?.aiProvider === 'mistral' ? 'mistral' : 'standard',
  };
}
