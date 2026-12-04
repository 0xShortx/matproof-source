/**
 * HuggingFace Hub integration handler.
 *
 * Discovery surfaces models hosted under the org's namespace plus
 * popular model usage. Pulls model cards (Annex XI tech docs) and
 * training data summaries for GPAI compliance.
 */

export interface HuggingFaceCredentials {
  api_token: string;
  /** Optional: scope to a specific org/user namespace */
  organization: string;
}

export interface HuggingFaceFinding {
  title: string;
  description: string;
  remediation: string;
  status: string;
  severity: string;
  resultDetails: any;
}

export interface HuggingFaceModel {
  id: string;
  modelId: string;
  pipeline_tag?: string;
  tags?: string[];
  downloads?: number;
  likes?: number;
  cardData?: Record<string, unknown>;
  lastModified?: string;
}

const HF_BASE = 'https://huggingface.co';

// Alias the global fetch to avoid shadowing by our exported `fetch` name.
const httpFetch = globalThis.fetch.bind(globalThis);

function authHeaders(credentials: HuggingFaceCredentials): Record<string, string> {
  return {
    Authorization: `Bearer ${credentials.api_token}`,
    'Content-Type': 'application/json',
  };
}

export async function listOrgModels(
  credentials: HuggingFaceCredentials,
): Promise<HuggingFaceModel[]> {
  if (!credentials.organization) return [];
  const url = `${HF_BASE}/api/models?author=${encodeURIComponent(credentials.organization)}&full=true&limit=100`;
  const res = await httpFetch(url, { headers: authHeaders(credentials) });
  if (!res.ok) {
    throw new Error(`HuggingFace /api/models returned ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as HuggingFaceModel[];
}

export async function getModelCard(
  credentials: HuggingFaceCredentials,
  modelId: string,
): Promise<{ cardData?: Record<string, unknown>; modelCardUrl: string }> {
  const url = `${HF_BASE}/api/models/${encodeURIComponent(modelId)}`;
  const res = await httpFetch(url, { headers: authHeaders(credentials) });
  if (!res.ok) {
    return { modelCardUrl: `${HF_BASE}/${modelId}` };
  }
  const body = (await res.json()) as { cardData?: Record<string, unknown> };
  return {
    cardData: body.cardData,
    modelCardUrl: `${HF_BASE}/${modelId}`,
  };
}

export async function whoami(
  credentials: HuggingFaceCredentials,
): Promise<{ name?: string; type?: string }> {
  const res = await httpFetch(`${HF_BASE}/api/whoami-v2`, { headers: authHeaders(credentials) });
  if (!res.ok) {
    throw new Error(`HuggingFace /api/whoami-v2 returned ${res.status}`);
  }
  return (await res.json()) as { name?: string; type?: string };
}

export async function fetch(credentials: HuggingFaceCredentials): Promise<HuggingFaceFinding[]> {
  const findings: HuggingFaceFinding[] = [];

  try {
    const me = await whoami(credentials);
    findings.push({
      title: 'HuggingFace API availability',
      description: `Authenticated as ${me.name ?? 'unknown'} (${me.type ?? 'user'}).`,
      remediation: '',
      status: 'PASSED',
      severity: 'INFO',
      resultDetails: { whoami: me },
    });

    if (credentials.organization) {
      const models = await listOrgModels(credentials);
      findings.push({
        title: 'HuggingFace model inventory',
        description: `Found ${models.length} model(s) under namespace "${credentials.organization}". Each will be tracked as an AiSystem and have its model card stored as Annex XI evidence.`,
        remediation:
          'Review the inventory. Models marked as deprecated should be retired from production use.',
        status: 'INFO',
        severity: 'LOW',
        resultDetails: {
          models: models.slice(0, 50).map((m) => ({
            id: m.id,
            pipeline_tag: m.pipeline_tag,
            downloads: m.downloads,
            lastModified: m.lastModified,
          })),
        },
      });
    }
  } catch (err) {
    findings.push({
      title: 'HuggingFace API availability',
      description: `Failed to authenticate: ${(err as Error).message}`,
      remediation: 'Verify the API token has at least read scope.',
      status: 'FAILED',
      severity: 'HIGH',
      resultDetails: { error: (err as Error).message },
    });
  }

  return findings;
}
