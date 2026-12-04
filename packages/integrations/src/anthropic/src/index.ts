/**
 * Anthropic integration handler.
 *
 * Anthropic does not currently expose a public /v1/models listing endpoint.
 * Discovery uses a hardcoded model registry; availability is probed via a
 * minimal /v1/messages call to a small/cheap model.
 */

export interface AnthropicCredentials {
  api_key: string;
}

export interface AnthropicFinding {
  title: string;
  description: string;
  remediation: string;
  status: string;
  severity: string;
  resultDetails: any;
}

const ANTHROPIC_BASE = 'https://api.anthropic.com';

// Alias the global fetch to avoid shadowing by our exported `fetch` name.
const httpFetch = globalThis.fetch.bind(globalThis);

/** Models supported by matproof's GPAI registry. Update as Anthropic releases more. */
export const KNOWN_ANTHROPIC_MODELS = [
  'claude-opus-4-7',
  'claude-opus-4-6',
  'claude-sonnet-4-6',
  'claude-haiku-4-5',
];

function authHeaders(credentials: AnthropicCredentials): Record<string, string> {
  return {
    'x-api-key': credentials.api_key,
    'anthropic-version': '2023-06-01',
    'Content-Type': 'application/json',
  };
}

/**
 * Probe a single model with a minimal request to verify the key works
 * and the model is accessible to this org.
 */
export async function probeModel(
  credentials: AnthropicCredentials,
  model: string,
): Promise<{ accessible: boolean; error?: string }> {
  try {
    const res = await httpFetch(`${ANTHROPIC_BASE}/v1/messages`, {
      method: 'POST',
      headers: authHeaders(credentials),
      body: JSON.stringify({
        model,
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }],
      }),
    });
    if (res.ok) return { accessible: true };
    if (res.status === 401 || res.status === 403) {
      return { accessible: false, error: `auth: ${res.status}` };
    }
    if (res.status === 404) return { accessible: false, error: 'model not found' };
    return { accessible: false, error: `${res.status}: ${await res.text()}` };
  } catch (err) {
    return { accessible: false, error: (err as Error).message };
  }
}

export async function fetch(credentials: AnthropicCredentials): Promise<AnthropicFinding[]> {
  const findings: AnthropicFinding[] = [];

  // Probe the cheapest model as the auth check
  const probe = await probeModel(credentials, 'claude-haiku-4-5');

  if (probe.accessible) {
    findings.push({
      title: 'Anthropic API availability',
      description:
        'Successfully authenticated with the Anthropic API (probed claude-haiku-4-5). AI-system discovery enumerates known Claude model variants.',
      remediation: '',
      status: 'PASSED',
      severity: 'INFO',
      resultDetails: { knownModels: KNOWN_ANTHROPIC_MODELS },
    });
  } else {
    findings.push({
      title: 'Anthropic API availability',
      description: `Failed to authenticate with the Anthropic API: ${probe.error ?? 'unknown error'}.`,
      remediation:
        'Verify the API key is valid and has access to at least one Claude model variant.',
      status: 'FAILED',
      severity: 'HIGH',
      resultDetails: { error: probe.error },
    });
  }

  return findings;
}
