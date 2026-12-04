/**
 * @matproof/ai — central AI provider layer.
 *
 * All confidential inference goes to Privatemode (Edgeless Systems) through
 * the self-hosted `privatemode-proxy` (Kamal accessory). The proxy performs
 * hardware attestation (AMD SEV-SNP) and end-to-end encryption; the app only
 * ever talks plain OpenAI-compatible HTTP to the proxy on the internal
 * Docker network. The API key lives in the proxy (`--apiKey`), never here.
 *
 * Model/provider swaps happen in ONE place: the MODELS registry below.
 * Routing rationale per workload: docs/privatemode-migration-2026-06/plan.md §6
 * (eval-gated 2026-06-09; 12/15 prod call-sites GREEN).
 *
 * NOT routed here (still on frontier providers, see plan §6):
 *  - policy prose generation (gpt-5) — kimi scored 4/5, decision open
 *  - the 2 agentic chat routes — pending tool-enabled Phase 0b retest
 *  - file content extraction (Claude vision) — multimodal unverified
 */
import { createOpenAI, openai, type OpenAIProvider } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { createMistral } from '@ai-sdk/mistral';
import { wrapLanguageModel, type EmbeddingModel, type LanguageModel } from 'ai';

export const PRIVATEMODE_URL = process.env.PRIVATEMODE_URL ?? 'http://privatemode-proxy:8080/v1';

/**
 * Semantic model registry — the single switchboard. When Privatemode ships a
 * stronger model, change one line here and every call-site follows.
 */
export const MODELS = {
  /** cheap + strong structured generation (DPIA, FRIA, Annex IV, conformity) */
  fast: 'gpt-oss-120b',
  /**
   * fast + reliable: classifications (NIS2/CRA/DORA/AI-system) and RAG.
   *
   * Was gemma-4-31b, which Privatemode has DEPRECATED and marked for removal
   * (docs.privatemode.ai/models/overview — migrate to gpt-oss-120b or
   * kimi-k2.6). Six confidential call-sites ran on it, so leaving it would
   * have broken enclave orgs the day it was withdrawn.
   *
   * Chose gpt-oss-120b over kimi-k2.6: this role is high-volume
   * classification and RAG, where kimi's 256k context and reasoning are cost
   * we do not need. That collapses `fast` and `balanced` onto one model in
   * confidential mode today — the roles stay separate so they can diverge
   * again when Privatemode ships a mid-tier.
   */
  balanced: 'gpt-oss-120b',
  /** highest ceiling: policy editing, agentic/tool flows (vendor rec) */
  frontier: 'kimi-k2.6',
  /** embeddings — ALWAYS pass { dimensions: 2560 } (Phase 2 re-index) */
  embedding: 'qwen3-embedding-4b',
} as const;

export type ModelRole = keyof typeof MODELS;

/**
 * STANDARD (non-confidential) models — the DEFAULT path for orgs that have NOT
 * opted into Confidential AI. NOT constrained to enclave open-weights, so we use
 * the best accuracy: OpenAI GPT-5.5 for high-volume classification, Anthropic
 * Claude Opus 4.8 for the high-quality roles (policy editing, agentic chat,
 * long-form generation). All env-overridable so models can be tuned without a
 * code deploy. No enclave proxy dependency — the base product just works.
 */
const STD = {
  fast: process.env.STD_FAST_MODEL ?? 'gpt-5.5',
  balanced: process.env.STD_BALANCED_MODEL ?? 'gpt-5.5',
  frontier: process.env.STD_FRONTIER_MODEL ?? 'claude-opus-4-8',
  prose: process.env.STD_PROSE_MODEL ?? 'claude-opus-4-8',
} as const;

/** Standard chat model for a role — OpenAI for fast/balanced, Anthropic for frontier. */
function standardChat(role: ModelRole) {
  if (role === 'frontier') return anthropic(STD.frontier);
  return openai.chat(role === 'fast' ? STD.fast : STD.balanced);
}

/**
 * MISTRAL (EU) models — the standard path for orgs whose Settings say
 * `aiProvider = mistral`. Mistral La Plateforme, Paris, no training on API
 * data. Eval-gated 2026-09-08 (docs/mistral-provider-choice-2026-09/eval):
 * 29/31 cases pass, 14/15 tasks GREEN. RED: the policy-editor chat (returns
 * a snippet instead of the full document) — routed anyway by Malte's
 * decision, with a note on the Settings page.
 */
const MISTRAL = {
  fast: process.env.MISTRAL_FAST_MODEL ?? 'mistral-small-latest',
  balanced: process.env.MISTRAL_BALANCED_MODEL ?? 'mistral-small-latest',
  frontier: process.env.MISTRAL_FRONTIER_MODEL ?? 'mistral-medium-latest',
  prose: process.env.MISTRAL_PROSE_MODEL ?? 'mistral-medium-latest',
} as const;

export type AiProviderChoice = 'standard' | 'mistral';

/**
 * Routing decision for one organisation. Resolve it with
 * `resolveAiRouting(db, orgId)` from @matproof/db and pass it through.
 * Both fields are REQUIRED (see the note on `model()` below for why).
 */
export interface AiRouting {
  confidential: boolean;
  provider: AiProviderChoice;
}

/** For call-sites with NO organisation in scope. A decision on the record. */
export const STANDARD_ROUTING: AiRouting = Object.freeze({
  confidential: false,
  provider: 'standard',
}) as AiRouting;

const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY ?? '';
export const MISTRAL_AVAILABLE = MISTRAL_API_KEY.length > 0;

const mistralProvider = createMistral({ apiKey: MISTRAL_API_KEY || 'missing' });

/**
 * Thrown when an org chose Mistral and the platform has no MISTRAL_API_KEY.
 * Fail closed for the same reason as the enclave: routing an org that picked
 * EU residency to a US provider would be an undisclosed transfer.
 */
export class MistralInferenceUnavailableError extends Error {
  readonly code = 'MISTRAL_INFERENCE_UNAVAILABLE';
  constructor(site: string) {
    super(
      `Mistral inference was requested for "${site}" but MISTRAL_API_KEY is not set. ` +
        `Refusing to fall back to OpenAI/Anthropic: this organisation chose EU residency. ` +
        `Set the key, or switch the org back to the standard provider.`,
    );
    this.name = 'MistralInferenceUnavailableError';
  }
}

/**
 * Mistral model with strict JSON-schema mode pre-applied. Without
 * `strictJsonSchema`, Mistral emits `null` for optional string fields and
 * generateObject fails Zod validation (seen on nis2/small-design-studio in
 * the eval). Call-sites pass no providerOptions, so the middleware sets them.
 */
export const MISTRAL_STRICT_OPTIONS = { structuredOutputs: true, strictJsonSchema: true } as const;

/** Exported for tests: injects MISTRAL_STRICT_OPTIONS into every request. */
export const mistralStrictMiddleware = {
  transformParams: async ({ params }: { params: any }) => ({
    ...params,
    providerOptions: {
      ...params.providerOptions,
      mistral: { ...(params.providerOptions?.mistral ?? {}), ...MISTRAL_STRICT_OPTIONS },
    },
  }),
};

function mistralChat(id: string): LanguageModel {
  return wrapLanguageModel({ model: mistralProvider(id), middleware: mistralStrictMiddleware });
}

function requireMistral(site: string): void {
  if (MISTRAL_AVAILABLE) return;
  throw new MistralInferenceUnavailableError(site);
}

type ChatRole = Exclude<ModelRole, 'embedding'> | 'prose';

/** Non-confidential route: the org's chosen provider. */
function providerChat(role: ChatRole, routing: AiRouting, site: string) {
  if (routing.provider === 'mistral') {
    requireMistral(site);
    return mistralChat(MISTRAL[role]);
  }
  if (role === 'prose') return anthropic(STD.prose);
  return standardChat(role);
}

/**
 * Is the Privatemode enclave actually reachable? In pass-through auth the key is
 * 'placeholder' until a real PRIVATEMODE_API_KEY is injected AND a proxy exists.
 */
export const CONFIDENTIAL_AVAILABLE =
  (process.env.PRIVATEMODE_API_KEY ?? 'placeholder') !== 'placeholder';

/**
 * Thrown when an org entitled to Confidential AI asks for inference and the
 * enclave is not configured.
 *
 * We FAIL CLOSED. This used to warn and silently fall back to Anthropic or
 * OpenAI, which for a supervised customer is an undisclosed transfer of their
 * data to a third country. A financial entity under DORA, or a Hungarian
 * institution under MNB Recommendation 2/2025 point 17, has to document every
 * jurisdiction its data touches. A `console.warn` on our server is not a
 * disclosure to them.
 *
 * An error the customer can see beats a data flow they cannot.
 */
export class ConfidentialInferenceUnavailableError extends Error {
  readonly code = 'CONFIDENTIAL_INFERENCE_UNAVAILABLE';
  constructor(site: string) {
    super(
      `Confidential inference was requested for "${site}" but the Privatemode enclave ` +
        `is not configured (PRIVATEMODE_API_KEY unset or 'placeholder'). Refusing to ` +
        `fall back to a standard provider: that would route this organisation's data ` +
        `outside the attested EU enclave without disclosure. Fix the enclave, or remove ` +
        `the org's confidential-inference entitlement.`,
    );
    this.name = 'ConfidentialInferenceUnavailableError';
  }
}

/**
 * Local/CI escape hatch. Deliberately impossible to switch on in production:
 * the NODE_ENV check is not env-overridable, so setting the flag on a prod
 * host does nothing.
 */
const ALLOW_DEV_FALLBACK =
  process.env.NODE_ENV !== 'production' && process.env.ALLOW_CONFIDENTIAL_FALLBACK === 'true';

/**
 * Gate every confidential path. Returns if the enclave is usable, throws if not.
 * Never returns "use the standard provider instead" for a confidential request.
 */
function requireEnclave(site: string): void {
  if (CONFIDENTIAL_AVAILABLE) return;
  if (ALLOW_DEV_FALLBACK) {
    console.warn(
      `[ai] DEV ONLY: confidential "${site}" is falling back to a standard provider ` +
        `because ALLOW_CONFIDENTIAL_FALLBACK=true. This cannot happen in production.`,
    );
    return;
  }
  throw new ConfidentialInferenceUnavailableError(site);
}

/** Route one chat role: confidential → Privatemode enclave or throw; otherwise
 *  the org's provider (Mistral EU, or the unchanged standard path). */
function routeChat(role: ModelRole, routing: AiRouting) {
  if (routing.confidential) {
    requireEnclave(`model:${role}`);
    if (CONFIDENTIAL_AVAILABLE) return pm.chat(MODELS[role]);
  }
  // `embedding` is not a chat role; it has its own embeddingModel(). Treat it
  // like `balanced` here so the type stays total, matching standardChat().
  return providerChat(role === 'embedding' ? 'balanced' : role, routing, `model:${role}`);
}

type FetchFunction = NonNullable<NonNullable<Parameters<typeof createOpenAI>[0]>['fetch']>;

/** Injects extra JSON fields into /chat/completions request bodies (proxy
 * options like `chat_template_kwargs` that the Vercel SDK has no param for). */
function withBody(extra: Record<string, unknown>): FetchFunction {
  const wrapped = async (url: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (init?.body && typeof init.body === 'string' && String(url).includes('/chat/completions')) {
      init = { ...init, body: JSON.stringify({ ...JSON.parse(init.body), ...extra }) };
    }
    return fetch(url, init);
  };
  // satisfy Bun's `typeof fetch` shape (preconnect etc.) without losing them
  return Object.assign(wrapped, fetch) as FetchFunction;
}

// Proxy runs in pass-through auth mode: clients send the real Privatemode
// key as Bearer. ('placeholder' fallback keeps local runs against a
// key-configured proxy working.)
const PRIVATEMODE_API_KEY = process.env.PRIVATEMODE_API_KEY ?? 'placeholder';

export const pm: OpenAIProvider = createOpenAI({
  baseURL: PRIVATEMODE_URL,
  apiKey: PRIVATEMODE_API_KEY,
});

const pmNoThink: OpenAIProvider = createOpenAI({
  baseURL: PRIVATEMODE_URL,
  apiKey: PRIVATEMODE_API_KEY,
  fetch: withBody({ chat_template_kwargs: { thinking: false } }),
});

/**
 * Chat model by semantic role.
 *
 * Always `.chat()`: the SDK's default `pm(id)` targets the OpenAI Responses
 * API (/v1/responses), which the privatemode-proxy does not expose → 404.
 */
/**
 * `confidential` is REQUIRED, deliberately.
 *
 * It used to default to false, which made honouring Confidential AI Mode a
 * thing every call-site had to remember — and across apps/api and apps/app,
 * 21 of 22 call-sites forgot. Worse, three of them LOOKED correct:
 *
 *     confidential ? aiModel('frontier') : anthropic('claude-sonnet-4-6')
 *
 * The ternary reads as routing, but `aiModel` without the flag returns the
 * standard model — which for `frontier` is Anthropic. Both branches went to
 * Anthropic. That passes review.
 *
 * Making the parameter required turns "did you think about where this org's
 * data goes?" into a compile error. The same applies to `provider` since
 * 2026-09-08: an org that chose Mistral for EU residency must not lose that
 * choice in a helper that forgot to pass it. Call-sites with no org in scope
 * pass `STANDARD_ROUTING` explicitly, which is a decision on the record
 * rather than an omission.
 */
export function model(role: ModelRole, opts: AiRouting): LanguageModel {
  return routeChat(role, opts);
}

/** Alias for call-sites where `model({...})` would shadow the `model:` property. */
export const aiModel = model;

/**
 * kimi with reasoning disabled (`chat_template_kwargs: { thinking: false }`).
 * REQUIRED for every kimi `generateObject` call — with thinking on, kimi
 * leaks chain-of-thought into JSON field values (vendor-confirmed fix,
 * validated Phase 0b). Also much faster (the 60–170s latency was reasoning).
 */
export function frontierStructured(opts: AiRouting): LanguageModel {
  if (opts.confidential) {
    requireEnclave('frontierStructured');
    if (CONFIDENTIAL_AVAILABLE) return pmNoThink.chat(MODELS.frontier);
  }
  return providerChat('frontier', opts, 'frontierStructured');
}

/**
 * Confidential-mode router for the "held" frontier sites (policy prose, agentic
 * chats). When an org has the `confidential-inference` entitlement, its AI runs
 * entirely on Privatemode so NO data leaves the attested EU enclave; otherwise
 * it stays on the frontier default (no quality regression for everyone else).
 *
 * Long-form PROSE (streamText / generateObject): confidential → kimi with
 * reasoning OFF, so chain-of-thought can't bleed into the streamed document.
 * The frontier default is gpt-5 (OPENAI_POLICY_MODEL override preserved).
 */
export function proseModel(opts: AiRouting): LanguageModel {
  if (opts.confidential) {
    requireEnclave('proseModel');
    if (CONFIDENTIAL_AVAILABLE) return pmNoThink.chat(MODELS.frontier);
  }
  return providerChat('prose', opts, 'proseModel');
}

// AGENTIC tool-using chats (main compliance chat, policy chat): Blocker E
// CLEARED 2026-06-11 (phase0c-tools eval — kimi does multi-step tool-calling on
// Privatemode correctly: selects tools, valid args, chains steps, integrates
// results). Those call-sites route confidentially via `model('frontier')` =
// kimi with reasoning ON (tool-calling needs it), with their existing
// gpt-5/claude model as the non-confidential default.

/** Which Upstash Vector index a vector lives in. One index per embedding model. */
export type EmbeddingIndexKey = 'eu' | 'confidential';

export interface EmbeddingRoute {
  model: EmbeddingModel<string>;
  /** Vector length the index for this route was created with. */
  dimensions: number;
  index: EmbeddingIndexKey;
  /** Human-readable, for logs and the Settings page. */
  label: string;
}

export const MISTRAL_EMBEDDING_MODEL = process.env.MISTRAL_EMBED_MODEL ?? 'mistral-embed';
export const MISTRAL_EMBEDDING_DIMENSIONS = 1024;
export const ENCLAVE_EMBEDDING_DIMENSIONS = 2560;

/**
 * Embeddings, routed like chat. NOTHING here goes to OpenAI.
 *
 *  - confidential org → qwen3-embedding-4b inside the Privatemode enclave
 *    (2560 dims, index `confidential`). Fails closed like every enclave path.
 *  - every other org (standard or Mistral) → mistral-embed in Paris
 *    (1024 dims, index `eu`). Fails closed without MISTRAL_API_KEY.
 *
 * The two routes write to two different Upstash indexes, because an index has
 * one fixed dimension. Query and write for an org MUST use the same route, so
 * resolve it once per operation from the org (`resolveAiRouting`) and pass the
 * result down; never pick a model by hand at a call-site.
 *
 * History: until 2026-09 `embeddingModel()` took no routing and always called
 * OpenAI text-embedding-3-small (1536) — also for confidential orgs, which
 * made "no data leaves the enclave" false. This closes that gap.
 */
export function embeddingRoute(routing: AiRouting): EmbeddingRoute {
  if (routing.confidential) {
    requireEnclave('embedding');
    if (CONFIDENTIAL_AVAILABLE) {
      return {
        model: pm.textEmbeddingModel(MODELS.embedding),
        dimensions: ENCLAVE_EMBEDDING_DIMENSIONS,
        index: 'confidential',
        label: `privatemode/${MODELS.embedding}`,
      };
    }
    // DEV ONLY fallback (requireEnclave returned): use the EU route.
  }
  requireMistral('embedding');
  return {
    model: mistralProvider.textEmbeddingModel(MISTRAL_EMBEDDING_MODEL),
    dimensions: MISTRAL_EMBEDDING_DIMENSIONS,
    index: 'eu',
    label: `mistral/${MISTRAL_EMBEDDING_MODEL}`,
  };
}

// Regulatory citation ground-truth + verification (see citations.ts).
export { CITATION_GUIDE, buildCitationGuide, verifyCitations } from './citations';

// Completeness critic — catches omissions (see completeness.ts).
export { assessCompleteness } from './completeness';
export type { CompletenessVerdict } from './completeness';

/**
 * The model to use for the citation-verification pass. MUST follow the same
 * confidentiality routing as generation: in confidential mode the policy text
 * stays in the enclave (kimi), otherwise the frontier default. NEVER send a
 * confidential org's policy text to OpenAI for verification — that would defeat
 * the confidential guarantee.
 */
export function citationVerifierModel(opts: { confidential: boolean }): LanguageModel {
  if (opts.confidential) {
    requireEnclave('citationVerifierModel');
    if (CONFIDENTIAL_AVAILABLE) return pmNoThink.chat(MODELS.frontier);
  }
  return anthropic(STD.prose);
}
