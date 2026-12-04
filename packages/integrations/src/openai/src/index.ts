/**
 * OpenAI integration handler.
 *
 * The legacy `IntegrationHandler.fetch()` contract returns an
 * `IntegrationFinding[]` for the Integration/IntegrationResult tables, used
 * by matproof's existing integration UI to surface availability/health.
 *
 * AI-system auto-discovery (creating `AiSystem` rows from the OpenAI org's
 * deployed models) lives in a separate Trigger.dev task at
 * `apps/api/src/trigger/ai-systems/discover-from-integrations.ts` so that
 * the legacy handler interface stays narrow. That task reads the same
 * encrypted credentials and calls `listModels()` exported from this file.
 */

export interface OpenAICredentials {
  api_key: string;
  /** Optional: scope discovery to a specific OpenAI organization id (org-...) */
  organization_id?: string;
}

export interface OpenAIFinding {
  title: string;
  description: string;
  remediation: string;
  status: string;
  severity: string;
  resultDetails: any;
}

export interface OpenAIModel {
  id: string;
  object: string;
  created: number;
  owned_by: string;
}

const OPENAI_BASE = 'https://api.openai.com';

// Alias the global fetch to avoid shadowing by our exported `fetch` name.
const httpFetch = globalThis.fetch.bind(globalThis);

function authHeaders(credentials: OpenAICredentials): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${credentials.api_key}`,
    'Content-Type': 'application/json',
  };
  if (credentials.organization_id) {
    headers['OpenAI-Organization'] = credentials.organization_id;
  }
  return headers;
}

/**
 * List models the API key has access to. Used both by the availability
 * fetch (below) and by the AI-system discovery Trigger.dev task.
 */
export async function listModels(credentials: OpenAICredentials): Promise<OpenAIModel[]> {
  const res = await httpFetch(`${OPENAI_BASE}/v1/models`, {
    method: 'GET',
    headers: authHeaders(credentials),
  });
  if (!res.ok) {
    throw new Error(`OpenAI /v1/models returned ${res.status}: ${await res.text()}`);
  }
  const body = (await res.json()) as { data: OpenAIModel[] };
  return body.data ?? [];
}

/**
 * fetch() per the IntegrationHandler contract: returns availability findings.
 * Lists models (which doubles as an auth probe) and returns a single
 * pass/fail finding plus an inventory finding listing accessible models.
 */
export async function fetch(credentials: OpenAICredentials): Promise<OpenAIFinding[]> {
  const findings: OpenAIFinding[] = [];

  try {
    const models = await listModels(credentials);

    findings.push({
      title: 'OpenAI API availability',
      description:
        `Successfully authenticated against OpenAI API. ${models.length} model(s) accessible to this key.`,
      remediation: '',
      status: 'PASSED',
      severity: 'INFO',
      resultDetails: {
        modelCount: models.length,
        sampleModels: models.slice(0, 10).map((m) => m.id),
      },
    });

    findings.push({
      title: 'OpenAI model inventory',
      description:
        'List of OpenAI models accessible to the connected API key. Each model represents a third-party AI system that may need EU AI Act inventory tracking.',
      remediation:
        'Review the model list. Models actively used in production should be added to your AI System inventory (auto-discovery wires this up).',
      status: 'INFO',
      severity: 'LOW',
      resultDetails: {
        models: models.map((m) => ({
          id: m.id,
          owned_by: m.owned_by,
          created: m.created,
        })),
      },
    });
  } catch (err) {
    findings.push({
      title: 'OpenAI API availability',
      description: `Failed to authenticate against OpenAI API: ${(err as Error).message}`,
      remediation:
        'Verify the API key is valid, has the necessary scopes, and that the OpenAI organization id (if provided) is correct.',
      status: 'FAILED',
      severity: 'HIGH',
      resultDetails: { error: (err as Error).message },
    });
  }

  return findings;
}
