import {
  mapFindingToCreateInput,
  scanResultPayloadSchema,
  tallySeverities,
  type NormalizedFinding,
} from './cloud-posture.types';

const baseFinding: NormalizedFinding = {
  externalId: 'prowler-aws-s3_bucket_public_access-123-eu-central-1-my-bucket',
  checkId: 's3_bucket_public_access',
  title: 'S3 bucket allows public access',
  description: 'The bucket is public.',
  severity: 'high',
  resourceType: 'AwsS3Bucket',
  resourceId: 'arn:aws:s3:::my-bucket',
  region: 'eu-central-1',
  remediation: 'Enable Block Public Access.',
  frameworks: [{ name: 'ISO27001-2013', control: 'A.8.9' }],
  evidence: { status_code: 'FAIL' },
};

describe('mapFindingToCreateInput', () => {
  it('maps a normalized finding to a create input', () => {
    const input = mapFindingToCreateInput(baseFinding);
    expect(input.externalId).toBe(baseFinding.externalId);
    expect(input.checkId).toBe('s3_bucket_public_access');
    expect(input.severity).toBe('high');
    expect(input.resourceId).toBe('arn:aws:s3:::my-bucket');
    expect(input.frameworks).toEqual([{ name: 'ISO27001-2013', control: 'A.8.9' }]);
    expect(input.evidence).toEqual({ status_code: 'FAIL' });
  });

  it('dedupes + caps frameworks and truncates oversized evidence', () => {
    const manyDupes = Array.from({ length: 100 }, (_, i) => ({
      name: 'ISO27001-2013',
      control: `A.${i}`,
    }));
    // add 60 unique to exceed the cap of 40
    const input = mapFindingToCreateInput({
      ...baseFinding,
      frameworks: manyDupes,
      evidence: { status_code: 'FAIL', check_id: 'x', big: 'y'.repeat(20000) },
    });
    expect(input.frameworks.length).toBeLessThanOrEqual(40);
    // unique controls preserved (deduped by name:control), capped at 40
    expect(new Set(input.frameworks.map((m) => m.control)).size).toBe(
      input.frameworks.length,
    );
    expect(input.evidence).toEqual({
      _truncated: true,
      checkId: 'x',
      status_code: 'FAIL',
    });
  });

  it('truncates overly long titles and tolerates null optionals', () => {
    const input = mapFindingToCreateInput({
      ...baseFinding,
      title: 'x'.repeat(900),
      description: null,
      region: null,
      remediation: null,
    });
    expect(input.title.length).toBe(500);
    expect(input.description).toBeNull();
    expect(input.region).toBeNull();
    expect(input.remediation).toBeNull();
  });
});

describe('tallySeverities', () => {
  it('counts by severity bucket', () => {
    const counts = tallySeverities([
      baseFinding,
      { ...baseFinding, severity: 'critical' },
      { ...baseFinding, severity: 'medium' },
      { ...baseFinding, severity: 'informational' },
    ]);
    expect(counts).toEqual({
      criticalCount: 1,
      highCount: 1,
      mediumCount: 1,
      lowCount: 0,
    });
  });
});

describe('scanResultPayloadSchema', () => {
  it('accepts a valid success payload and defaults empties', () => {
    const parsed = scanResultPayloadSchema.parse({
      scanId: 'cps_1',
      providerScanId: 'cps_1',
      webhookToken: 'tok',
      status: 'success',
      findings: [baseFinding],
    });
    expect(parsed.findings).toHaveLength(1);
    expect(parsed.counts).toEqual({});
  });

  it('rejects an unknown severity', () => {
    const result = scanResultPayloadSchema.safeParse({
      scanId: 'cps_1',
      providerScanId: 'cps_1',
      webhookToken: 'tok',
      status: 'success',
      findings: [{ ...baseFinding, severity: 'catastrophic' }],
    });
    expect(result.success).toBe(false);
  });
});
