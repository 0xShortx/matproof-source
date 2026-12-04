import { opaRegoHandler, type ConftestPayload } from '@matproof/integration-platform';

describe('opa-rego handler.handleWebhook', () => {
  const handle = (payload: unknown) =>
    opaRegoHandler.handleWebhook!(payload, {});

  it('returns one finding per Conftest failure', async () => {
    const payload: ConftestPayload = [
      {
        filename: 'plan.json',
        namespace: 'compliance.sc28',
        successes: 0,
        failures: [
          {
            msg: '[SC-28] s3.primary: missing CMEK',
            metadata: {
              control_id: 'iso27001:a-8-24',
              framework: 'iso27001',
              severity: 'high',
              remediation: 'Add encryption.default_kms_key_name',
            },
          },
          {
            msg: '[SC-28] s3.logs: missing CMEK',
            metadata: { control_id: 'iso27001:a-8-24', severity: 'high' },
          },
        ],
      },
    ];

    const findings = await handle(payload);

    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({
      resourceType: 'iac:json',
      resourceId: 'plan.json#compliance.sc28:0',
      title: '[SC-28] s3.primary: missing CMEK',
      severity: 'high',
      remediation: 'Add encryption.default_kms_key_name',
    });
    expect(findings[0].rawPayload).toMatchObject({
      filename: 'plan.json',
      namespace: 'compliance.sc28',
      control_id: 'iso27001:a-8-24',
      framework: 'iso27001',
    });
  });

  it('defaults severity to medium when metadata omits it', async () => {
    const findings = await handle([
      {
        filename: 'main.tf',
        namespace: 'compliance.ac3',
        failures: [{ msg: 'public access not blocked' }],
      },
    ]);

    expect(findings).toHaveLength(1);
    expect(findings[0].severity).toBe('medium');
    expect(findings[0].remediation).toBeUndefined();
    expect((findings[0].rawPayload as Record<string, unknown>).control_id).toBeUndefined();
  });

  it('aggregates failures across multiple files with stable resourceIds', async () => {
    const findings = await handle([
      {
        filename: 'a.tf',
        namespace: 'compliance.x',
        failures: [{ msg: 'a1' }, { msg: 'a2' }],
      },
      {
        filename: 'b.tf',
        namespace: 'compliance.y',
        failures: [{ msg: 'b1' }],
      },
    ]);

    expect(findings.map((f) => f.resourceId)).toEqual([
      'a.tf#compliance.x:0',
      'a.tf#compliance.x:1',
      'b.tf#compliance.y:0',
    ]);
  });

  it('returns [] for files with no failures', async () => {
    const findings = await handle([
      { filename: 'plan.json', namespace: 'compliance.sc28', successes: 5 },
    ]);
    expect(findings).toEqual([]);
  });

  it('truncates titles longer than 200 chars', async () => {
    const longMsg = 'x'.repeat(500);
    const findings = await handle([
      { filename: 'a.tf', namespace: 'compliance.x', failures: [{ msg: longMsg }] },
    ]);

    expect(findings[0].title.length).toBe(200);
    expect(findings[0].title.endsWith('…')).toBe(true);
    expect(findings[0].description).toBe(longMsg);
  });

  it('returns [] for malformed payloads instead of throwing', async () => {
    await expect(handle(null)).resolves.toEqual([]);
    await expect(handle({ not: 'an array' })).resolves.toEqual([]);
    await expect(handle([{ missing: 'filename' }])).resolves.toEqual([]);
    await expect(handle('a string')).resolves.toEqual([]);
  });
});
