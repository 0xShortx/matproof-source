/**
 * Vendor sanctions screening against OpenSanctions.
 *
 * Shared by the `csrd-screen-single-vendor` Trigger.dev task and
 * CsrdService.screenVendorSanctions so both apply the same rules.
 *
 * Why these rules (live evidence, 2026-09-15): the previous code queried
 * `/match/default` and flagged every result with score >= 0.6. The `default`
 * collection also holds non-sanctions data, so Google, Microsoft, GitHub and
 * AWS came back as "potential match" from kp_rusi_reports,
 * gem_energy_ownership, ext_gleif, us_bis_export, us_ofac_enforcement and
 * us_sec_pause, and a vendor called "claude" matched regulatory actions
 * against people. None of those results carried a `sanction` topic. The same
 * names against `/match/sanctions` returned nothing for the four companies.
 * 11 of 19 real vendors were flagged that day.
 */

export const OPENSANCTIONS_MATCH_URL =
  'https://api.opensanctions.org/match/sanctions';

/**
 * Minimum OpenSanctions score for a sanctions hit. 0.6 produced fuzzy name
 * noise; a sanction-tagged company at 0.71 on 2026-09-15 was a different
 * entity with a similar name. Real listings of the vendor itself score
 * >= 0.8.
 */
export const SANCTIONS_MATCH_THRESHOLD = 0.8;

const ENTITY_SCHEMAS = new Set(['Company', 'Organization', 'LegalEntity']);

export interface OpenSanctionsResult {
  caption: string;
  score: number;
  match?: boolean;
  schema?: string;
  datasets?: string[];
  properties?: { topics?: string[] };
}

export interface SanctionsMatch {
  list: string;
  matchType: 'exact' | 'fuzzy';
  matchedName: string;
  score: number;
  topics: string[];
}

export class OpenSanctionsApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`OpenSanctions API error ${status}: ${body.slice(0, 200)}`);
    this.name = 'OpenSanctionsApiError';
  }

  get isAuthError(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

/** True when a result is a sanctions listing of an organisation, not a person or other data. */
export function isSanctionsMatch(result: OpenSanctionsResult): boolean {
  if (!(result.score >= SANCTIONS_MATCH_THRESHOLD)) return false;
  if (result.match === false) return false;
  if (!result.schema || !ENTITY_SCHEMAS.has(result.schema)) return false;
  const topics = result.properties?.topics ?? [];
  return topics.some((topic) => topic.startsWith('sanction'));
}

export async function screenCompanyAgainstSanctions(opts: {
  name: string;
  leiCode?: string | null;
  apiKey?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ matches: SanctionsMatch[]; totalResults: number }> {
  const { name, leiCode, apiKey, fetchImpl = fetch } = opts;

  const properties: Record<string, string[]> = { name: [name] };
  if (leiCode) properties.leiCode = [leiCode];

  const response = await fetchImpl(OPENSANCTIONS_MATCH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `ApiKey ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      queries: { q0: { schema: 'Company', properties } },
    }),
  });

  if (!response.ok) {
    throw new OpenSanctionsApiError(response.status, await response.text());
  }

  const data = (await response.json()) as {
    responses?: { q0?: { results?: OpenSanctionsResult[] } };
  };
  const results = data.responses?.q0?.results ?? [];

  const matches = results.filter(isSanctionsMatch).map((r) => ({
    list: (r.datasets ?? []).join(', '),
    matchType: r.score >= 0.9 ? ('exact' as const) : ('fuzzy' as const),
    matchedName: r.caption,
    score: r.score,
    topics: r.properties?.topics ?? [],
  }));

  return { matches, totalResults: results.length };
}
