import {
  OPENSANCTIONS_MATCH_URL,
  OpenSanctionsApiError,
  SANCTIONS_MATCH_THRESHOLD,
  screenCompanyAgainstSanctions,
  type OpenSanctionsResult,
} from './opensanctions';

function mockFetch(results: OpenSanctionsResult[], status = 200) {
  return jest.fn(() =>
    Promise.resolve(
      status === 200
        ? new Response(JSON.stringify({ responses: { q0: { results } } }), {
            status,
          })
        : new Response('denied', { status }),
    ),
  ) as unknown as jest.MockedFunction<typeof fetch>;
}

// Shapes copied from live OpenSanctions responses on 2026-09-15.
const bigTechNonSanctions: OpenSanctionsResult[] = [
  {
    caption: 'Microsoft Corporation',
    score: 1,
    match: true,
    schema: 'Company',
    datasets: ['ext_gleif', 'us_bis_export', 'us_ofac_enforcement'],
    properties: { topics: ['corp.public', 'export.risk', 'reg.action'] },
  },
  {
    caption: 'Microsoft',
    score: 1,
    match: true,
    schema: 'Company',
    datasets: ['kp_rusi_reports'],
    properties: {},
  },
];

describe('screenCompanyAgainstSanctions', () => {
  it('queries the sanctions collection, not default', async () => {
    const fetchImpl = mockFetch([]);
    await screenCompanyAgainstSanctions({
      name: 'Google',
      apiKey: 'k',
      fetchImpl,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      OPENSANCTIONS_MATCH_URL,
      expect.objectContaining({ method: 'POST' }),
    );
    expect(OPENSANCTIONS_MATCH_URL).toMatch(/\/match\/sanctions$/);
  });

  it('does not flag big-tech hits from non-sanctions datasets', async () => {
    const { matches, totalResults } = await screenCompanyAgainstSanctions({
      name: 'Microsoft',
      fetchImpl: mockFetch(bigTechNonSanctions),
    });
    expect(totalResults).toBe(2);
    expect(matches).toEqual([]);
  });

  it('does not flag a person with a regulatory action', async () => {
    const person: OpenSanctionsResult = {
      caption: 'Claude Hadjadj',
      score: 0.83,
      match: true,
      schema: 'LegalEntity',
      datasets: ['fr_amf_regulatory_sanctions'],
      properties: { topics: ['reg.action'] },
    };
    const { matches } = await screenCompanyAgainstSanctions({
      name: 'claude',
      fetchImpl: mockFetch([person]),
    });
    expect(matches).toEqual([]);
  });

  it('does not flag Person schema even with a sanction topic', async () => {
    const person: OpenSanctionsResult = {
      caption: 'Some Person',
      score: 0.95,
      match: true,
      schema: 'Person',
      datasets: ['eu_fsf'],
      properties: { topics: ['sanction'] },
    };
    const { matches } = await screenCompanyAgainstSanctions({
      name: 'x',
      fetchImpl: mockFetch([person]),
    });
    expect(matches).toEqual([]);
  });

  it('flags a sanction-tagged company at score 0.85', async () => {
    const hit: OpenSanctionsResult = {
      caption: 'Sanctioned LLC',
      score: 0.85,
      match: true,
      schema: 'Company',
      datasets: ['ua_nsdc_sanctions', 'eu_fsf'],
      properties: { topics: ['sanction'] },
    };
    const { matches } = await screenCompanyAgainstSanctions({
      name: 'Sanctioned LLC',
      fetchImpl: mockFetch([hit]),
    });
    expect(matches).toEqual([
      {
        list: 'ua_nsdc_sanctions, eu_fsf',
        matchType: 'fuzzy',
        matchedName: 'Sanctioned LLC',
        score: 0.85,
        topics: ['sanction'],
      },
    ]);
  });

  it('ignores the same company below the threshold (0.71)', async () => {
    expect(SANCTIONS_MATCH_THRESHOLD).toBe(0.8);
    const weak: OpenSanctionsResult = {
      caption: 'Similar Name LLC',
      score: 0.71,
      match: true,
      schema: 'Company',
      datasets: ['ext_ru_egrul', 'ua_nsdc_sanctions'],
      properties: { topics: ['sanction'] },
    };
    const { matches } = await screenCompanyAgainstSanctions({
      name: 'claude',
      fetchImpl: mockFetch([weak]),
    });
    expect(matches).toEqual([]);
  });

  it('ignores results the matcher itself rejected (match=false)', async () => {
    const rejected: OpenSanctionsResult = {
      caption: 'X',
      score: 0.9,
      match: false,
      schema: 'Company',
      datasets: ['eu_fsf'],
      properties: { topics: ['sanction.linked'] },
    };
    const { matches } = await screenCompanyAgainstSanctions({
      name: 'X',
      fetchImpl: mockFetch([rejected]),
    });
    expect(matches).toEqual([]);
  });

  it('sends the leiCode and API key when present', async () => {
    const fetchImpl = mockFetch([]);
    await screenCompanyAgainstSanctions({
      name: 'Acme',
      leiCode: '5493001KJTIIGC8Y1R12',
      apiKey: 'secret',
      fetchImpl,
    });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      queries: {
        q0: {
          schema: 'Company',
          properties: { name: ['Acme'], leiCode: ['5493001KJTIIGC8Y1R12'] },
        },
      },
    });
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'ApiKey secret',
    );
  });

  it('throws a typed error with the status on non-200', async () => {
    const err = await screenCompanyAgainstSanctions({
      name: 'Acme',
      fetchImpl: mockFetch([], 403),
    }).catch((e) => e);
    expect(err).toBeInstanceOf(OpenSanctionsApiError);
    expect(err.status).toBe(403);
    expect(err.isAuthError).toBe(true);
  });
});
