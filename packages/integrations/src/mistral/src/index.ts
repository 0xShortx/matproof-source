/**
 * Mistral AI integration handler.
 *
 * Mirrors the OpenAI handler: the legacy `IntegrationHandler.fetch()` contract
 * returns `IntegrationFinding[]` for the integration UI (availability +
 * inventory), while AI-system auto-discovery lives in the Trigger.dev task at
 * `apps/app/src/trigger/tasks/integration/discover-ai-systems.ts`, which calls
 * `listModels()` from this file.
 *
 * Mistral is EU-headquartered (Paris) and offers open-weight models, which is
 * why it matters for the DORA / NIS2 customer base: the same inventory that
 * flags a US provider's GDPR Chapter V exposure can show the EU alternative.
 *
 * API: GET https://api.mistral.ai/v1/models (Bearer auth). Model objects carry
 * `type: 'base' | 'fine-tuned'`; fine-tuned models are the customer's own
 * modified models and are surfaced separately because they embed training data
 * (Annex XI documentation, Art. 25 modified-provider duties).
 */

export interface MistralCredentials {
  api_key: string;
}

export interface MistralFinding {
  title: string;
  description: string;
  remediation: string;
  status: string;
  severity: string;
  resultDetails: any;
}

export interface MistralModelCapabilities {
  completion_chat?: boolean;
  completion_fim?: boolean;
  function_calling?: boolean;
  fine_tuning?: boolean;
  vision?: boolean;
  classification?: boolean;
}

export interface MistralModel {
  id: string;
  object?: string;
  created?: number;
  owned_by?: string;
  capabilities?: MistralModelCapabilities;
  /** 'base' for Mistral-published models, 'fine-tuned' for the customer's own. */
  type?: 'base' | 'fine-tuned' | string;
  /** Present on fine-tuned models: the fine-tuning job id. */
  job?: string;
  /** Base model a fine-tuned model was derived from. */
  root?: string;
  archived?: boolean;
  aliases?: string[];
  /** Human-readable name. Documented on base models; treat as optional. */
  name?: string;
  description?: string;
  max_context_length?: number;
  deprecation?: string | null;
}

export interface MistralAgentTool {
  type?: string;
  [key: string]: unknown;
}

/**
 * Agent object from GET /v1/agents (Agents API, beta). Only the fields the
 * inventory needs are typed; the rest is passed through untyped.
 */
export interface MistralAgent {
  id: string;
  object?: string;
  name: string;
  description?: string | null;
  model?: string;
  instructions?: string | null;
  tools?: MistralAgentTool[];
  handoffs?: string[] | null;
  version?: number;
  created_at?: string;
  updated_at?: string;
  deployment_chat?: boolean;
}

/** One canonical model with every id that resolves to it. */
export interface MistralCanonicalModel {
  /** Canonical id (the API's `name`, e.g. 'mistral-large-2512'). */
  id: string;
  /** All ids/aliases the key can use for this model, canonical first. */
  ids: string[];
  model: MistralModel;
}

/**
 * Collapse aliases onto their canonical model. The live API lists e.g.
 * 'codestral-latest', 'mistral-code-latest' and 'codestral-2508' as separate
 * rows that all carry `name: 'codestral-2508'`; one AI system, not three.
 * Models without a `name` stand alone. Order of first appearance is kept.
 */
export function canonicalModels(models: MistralModel[]): MistralCanonicalModel[] {
  const byId = new Map<string, MistralCanonicalModel>();
  for (const m of models) {
    const key = m.name && m.name.trim().length > 0 ? m.name : m.id;
    const existing = byId.get(key);
    if (existing) {
      if (!existing.ids.includes(m.id)) existing.ids.push(m.id);
      // Prefer the row whose id IS the canonical name as the representative.
      if (m.id === key) existing.model = m;
      continue;
    }
    byId.set(key, {
      id: key,
      ids: m.id === key ? [m.id] : [key, m.id].filter((x, i, a) => a.indexOf(x) === i),
      model: m,
    });
  }
  // Canonical id first where the API only listed aliases.
  for (const c of byId.values()) {
    const i = c.ids.indexOf(c.id);
    if (i > 0) {
      c.ids.splice(i, 1);
      c.ids.unshift(c.id);
    }
  }
  return [...byId.values()];
}

export interface MistralModelSummary {
  total: number;
  /** Distinct models after alias collapsing. */
  canonical: number;
  base: number;
  fineTuned: number;
  archived: number;
}

const MISTRAL_BASE = 'https://api.mistral.ai';

// Wrap the global fetch to avoid shadowing by our exported `fetch` name.
// Resolved per call, so tests can replace `globalThis.fetch` after import.
const httpFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  globalThis.fetch(input, init);

function authHeaders(credentials: MistralCredentials): Record<string, string> {
  return {
    Authorization: `Bearer ${credentials.api_key}`,
    Accept: 'application/json',
  };
}

export function isFineTuned(model: MistralModel): boolean {
  return model.type === 'fine-tuned' || typeof model.job === 'string';
}

/** Pure, network-free. Used by the inventory finding and by tests. */
export function summarizeModels(models: MistralModel[]): MistralModelSummary {
  let fineTuned = 0;
  let archived = 0;
  for (const m of models) {
    if (isFineTuned(m)) fineTuned += 1;
    if (m.archived === true) archived += 1;
  }
  return {
    total: models.length,
    canonical: canonicalModels(models).length,
    base: models.length - fineTuned,
    fineTuned,
    archived,
  };
}

/**
 * List models the API key has access to. Used both by the availability
 * fetch (below) and by the AI-system discovery Trigger.dev task.
 */
export async function listModels(credentials: MistralCredentials): Promise<MistralModel[]> {
  const res = await httpFetch(`${MISTRAL_BASE}/v1/models`, {
    method: 'GET',
    headers: authHeaders(credentials),
  });
  if (!res.ok) {
    throw new Error(`Mistral /v1/models returned ${res.status}: ${await res.text()}`);
  }
  const body = (await res.json()) as { data?: MistralModel[] };
  return Array.isArray(body.data) ? body.data : [];
}

const AGENTS_PAGE_SIZE = 100;
const AGENTS_MAX_PAGES = 20;

/**
 * List the agents configured under this key (Agents API, beta). Paginates
 * `page`/`page_size` until a short page. The endpoint returns a bare array;
 * an object with `data` is accepted too in case the beta shape changes.
 * Throws on a non-2xx response so callers decide whether "no agents endpoint"
 * is an error (discovery: no) or a finding (fetch: no finding, never claim
 * from nothing).
 */
export async function listAgents(credentials: MistralCredentials): Promise<MistralAgent[]> {
  const out: MistralAgent[] = [];
  for (let page = 0; page < AGENTS_MAX_PAGES; page += 1) {
    const res = await httpFetch(
      `${MISTRAL_BASE}/v1/agents?page=${page}&page_size=${AGENTS_PAGE_SIZE}`,
      { method: 'GET', headers: authHeaders(credentials) },
    );
    if (!res.ok) {
      throw new Error(`Mistral /v1/agents returned ${res.status}: ${await res.text()}`);
    }
    const body = (await res.json()) as MistralAgent[] | { data?: MistralAgent[] };
    const batch = Array.isArray(body) ? body : Array.isArray(body.data) ? body.data : [];
    out.push(...batch.filter((a) => a && typeof a.id === 'string'));
    if (batch.length < AGENTS_PAGE_SIZE) break;
  }
  return out;
}

/** Tool types an agent can call, deduplicated: 'web_search', 'function', ... */
export function agentToolTypes(agent: MistralAgent): string[] {
  const types = new Set<string>();
  for (const t of agent.tools ?? []) {
    if (t && typeof t.type === 'string') types.add(t.type);
  }
  return [...types].sort();
}

/**
 * fetch() per the IntegrationHandler contract: returns availability findings.
 * Lists models (which doubles as an auth probe) and returns a pass/fail
 * finding, an inventory finding, and — only when any exist — a finding that
 * lists the customer's fine-tuned models.
 */
export async function fetch(credentials: MistralCredentials): Promise<MistralFinding[]> {
  const findings: MistralFinding[] = [];

  try {
    const models = await listModels(credentials);
    const summary = summarizeModels(models);

    findings.push({
      title: 'Mistral API availability',
      description: `Successfully authenticated against the Mistral API. ${summary.canonical} model(s) accessible to this key (${summary.total} ids including aliases).`,
      remediation: '',
      status: 'PASSED',
      severity: 'INFO',
      resultDetails: {
        modelCount: summary.total,
        sampleModels: models.slice(0, 10).map((m) => m.id),
      },
    });

    findings.push({
      title: 'Mistral model inventory',
      description:
        'List of Mistral models accessible to the connected API key. Each model represents a third-party AI system that may need EU AI Act inventory tracking. Mistral AI is established in the EU (France), so GDPR Chapter V transfer exposure differs from US-based providers; review the data-processing terms all the same.',
      remediation:
        'Review the model list. Models actively used in production should be in your AI System inventory (auto-discovery creates them).',
      status: 'INFO',
      severity: 'LOW',
      resultDetails: {
        summary,
        models: models.map((m) => ({
          id: m.id,
          name: m.name ?? null,
          owned_by: m.owned_by ?? null,
          type: m.type ?? null,
          archived: m.archived === true,
          root: m.root ?? null,
          max_context_length: m.max_context_length ?? null,
          capabilities: m.capabilities ?? null,
          created: m.created ?? null,
        })),
      },
    });

    // Agents are the customer's own AI systems built on Mistral models. The
    // endpoint is beta; if it is unavailable we add no finding rather than a
    // failure, because the availability check above already passed.
    let agents: MistralAgent[] = [];
    try {
      agents = await listAgents(credentials);
    } catch {
      agents = [];
    }
    if (agents.length > 0) {
      findings.push({
        title: 'Mistral agents inventory',
        description: `${agents.length} agent(s) are configured under this key. Each agent is an AI system your organisation operates on top of a Mistral model: it carries its own instructions and tools and needs its own entry, risk classification and, where it interacts with people, Art. 50 transparency measures.`,
        remediation:
          'Register each agent as an AI system (auto-discovery creates them), record the base model, instructions owner and tools, and classify the use case.',
        status: 'INFO',
        severity: 'LOW',
        resultDetails: {
          agents: agents.map((a) => ({
            id: a.id,
            name: a.name,
            description: a.description ?? null,
            model: a.model ?? null,
            tools: agentToolTypes(a),
            handoffs: Array.isArray(a.handoffs) ? a.handoffs.length : 0,
            version: a.version ?? null,
            deployment_chat: a.deployment_chat === true,
            updated_at: a.updated_at ?? null,
          })),
        },
      });
    }

    const fineTuned = models.filter(isFineTuned);
    if (fineTuned.length > 0) {
      findings.push({
        title: 'Mistral fine-tuned models',
        description: `${fineTuned.length} fine-tuned model(s) exist under this key. A fine-tuned model embeds your training data and makes you a provider of a modified general-purpose model: Annex XI technical documentation and the Art. 25 obligations for substantial modification may apply.`,
        remediation:
          'Register each fine-tuned model as a modified third-party AI system, document the training data and the base model, and keep the fine-tuning job record as evidence.',
        status: 'INFO',
        severity: 'LOW',
        resultDetails: {
          models: fineTuned.map((m) => ({
            id: m.id,
            root: m.root ?? null,
            job: m.job ?? null,
            archived: m.archived === true,
            created: m.created ?? null,
          })),
        },
      });
    }
  } catch (err) {
    findings.push({
      title: 'Mistral API availability',
      description: `Failed to authenticate against the Mistral API: ${(err as Error).message}`,
      remediation:
        'Verify the API key is valid and not revoked. Create keys at console.mistral.ai under API Keys.',
      status: 'FAILED',
      severity: 'HIGH',
      resultDetails: { error: (err as Error).message },
    });
  }

  return findings;
}
