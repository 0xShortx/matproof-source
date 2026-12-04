import { buildChanges } from './audit-log.utils';

const noMembers: Record<string, string> = {};

/** buildChanges is the only caller of the (private) sanitizeValue, so the
 *  redaction rules are exercised through it — that is also the path the
 *  interceptor actually takes. */
function changed(body: Record<string, unknown>) {
  return buildChanges(body, null, noMembers);
}

describe('buildChanges — credential redaction', () => {
  it('redacts the exact-match sensitive keys', () => {
    const result = changed({ password: 'hunter2', apiKey: 'ak_live_1' });

    expect(result).toEqual({
      password: { previous: null, current: '[REDACTED]' },
      apiKey: { previous: null, current: '[REDACTED]' },
    });
  });

  it.each([
    'clientSecret',
    'client_secret',
    'secretAccessKey',
    'secret_access_key',
    'accessKeyId',
    'webhookSecret',
    'sessionToken',
    'githubToken',
    'bearerToken',
    'privateKeyPem',
    'totpCode',
    'passphrase',
  ])(
    'redacts credential-shaped key %s that the exact-match set misses',
    (key) => {
      const result = changed({ [key]: 'super-secret-value' });

      expect(result?.[key].current).toBe('[REDACTED]');
      expect(JSON.stringify(result)).not.toContain('super-secret-value');
    },
  );

  it.each([
    'clientId',
    'name',
    'roleArn',
    'externalId',
    'providerSlug',
    'regions',
  ])(
    'leaves non-credential key %s intact so the audit trail keeps its signal',
    (key) => {
      const result = changed({ [key]: 'visible-value' });

      expect(result?.[key].current).toBe('visible-value');
    },
  );

  // Regression for the confirmed leak: POST /v1/integrations/oauth-apps takes
  // clientSecret as a top-level body field. SENSITIVE_KEYS holds 'secret' but
  // not 'clientSecret', so the customer's OAuth secret was written verbatim
  // into AuditLog.data, readable by any role with app:read.
  it('never emits an OAuth app clientSecret anywhere in its output', () => {
    const result = changed({
      providerSlug: 'github',
      organizationId: 'org_123',
      clientId: 'Iv1.public-half',
      clientSecret: 'gho_THE_ACTUAL_SECRET',
      customScopes: ['repo', 'read:org'],
    });

    expect(JSON.stringify(result)).not.toContain('gho_THE_ACTUAL_SECRET');
    expect(result?.clientSecret.current).toBe('[REDACTED]');
    // The non-secret half stays readable — that is the point of the audit row.
    expect(result?.clientId.current).toBe('Iv1.public-half');
  });

  it('redacts the previous value too, not just the current one', () => {
    const result = buildChanges(
      { clientSecret: 'new-secret' },
      { clientSecret: 'old-secret' },
      noMembers,
    );

    expect(result?.clientSecret).toEqual({
      previous: '[REDACTED]',
      current: '[REDACTED]',
    });
    expect(JSON.stringify(result)).not.toContain('old-secret');
  });
});

describe('buildChanges — value summarization', () => {
  it('summarizes a nested object', () => {
    const result = changed({ metadata: { region: 'eu-central-1' } });

    expect(result?.metadata.current).toBe('[Object]');
  });

  it('keeps primitive array elements, which are real audit signal', () => {
    const result = changed({ customScopes: ['repo', 'read:org'] });

    expect(result?.customScopes.current).toEqual(['repo', 'read:org']);
  });

  // Arrays previously fell through the object check (`!Array.isArray(value)`)
  // and were logged verbatim, so a secret in a generically-named field inside
  // an array element bypassed redaction that the same field would have hit
  // one level up.
  it('summarizes object elements inside an array', () => {
    const result = changed({
      extraFields: [
        { label: 'API token', value: 'THE_SECRET_IN_AN_ARRAY' },
        { label: 'Region', value: 'eu-central-1' },
      ],
    });

    expect(result?.extraFields.current).toEqual(['[Object]', '[Object]']);
    expect(JSON.stringify(result)).not.toContain('THE_SECRET_IN_AN_ARRAY');
  });

  it('summarizes email attachment content rather than logging the payload', () => {
    const result = changed({
      subject: 'Your report',
      attachments: [{ filename: 'report.pdf', content: 'BASE64_FILE_BODY' }],
    });

    expect(JSON.stringify(result)).not.toContain('BASE64_FILE_BODY');
    expect(result?.subject.current).toBe('Your report');
  });

  it('serializes dates, including inside arrays', () => {
    const at = new Date('2026-07-29T10:00:00.000Z');
    const result = changed({ reviewDate: at, milestones: [at] });

    expect(result?.reviewDate.current).toBe('2026-07-29T10:00:00.000Z');
    expect(result?.milestones.current).toEqual(['2026-07-29T10:00:00.000Z']);
  });
});
