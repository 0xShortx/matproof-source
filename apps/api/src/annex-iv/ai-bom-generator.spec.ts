import { generateAiBom, AI_BOM_CONTEXT } from './ai-bom-generator';

const baseAiSystem = {
  id: 'ais_1',
  name: 'Resume Screener',
  version: '2.1.0',
  description: 'Filters CVs against role criteria',
  purpose: 'Recruitment pre-screening',
  provider: 'Acme Inc.',
  providerType: 'in_house',
  riskCategory: 'high_risk',
  annexIiiCategory: 'employment_workers',
  conformityStatus: 'in_progress',
  isGpaiModel: false,
  gpaiHasSystemicRisk: false,
  gpaiEstimatedFlops: null,
  gpaiModelCardUrl: null,
  gpaiTrainingDataSummary: null,
  gpaiCopyrightPolicy: false,
  humanOversightType: 'human_in_the_loop',
  deployedAt: new Date('2026-04-01T00:00:00Z'),
  lastAssessedAt: new Date('2026-05-15T00:00:00Z'),
  updatedAt: new Date('2026-05-23T00:00:00Z'),
};

describe('generateAiBom', () => {
  it('emits JSON-LD with the matproof ai-bom context', () => {
    const bom = generateAiBom({ aiSystem: baseAiSystem, annexIv: null });
    expect(bom['@context']).toBe(AI_BOM_CONTEXT);
    expect(bom['@type']).toBe('AiSystemBom');
    expect(bom.bomVersion).toBe('1.0');
  });

  it('emits the AiSystem identity + classification fields', () => {
    const bom = generateAiBom({ aiSystem: baseAiSystem, annexIv: null });
    expect(bom.aiSystem['@id']).toBe('ais_1');
    expect(bom.aiSystem.name).toBe('Resume Screener');
    expect(bom.aiSystem.riskClassification).toBe('high_risk');
    expect(bom.aiSystem.annexIiiCategory).toBe('employment_workers');
    expect(bom.aiSystem.humanOversight).toBe('human_in_the_loop');
  });

  it('emits a single model entry for non-GPAI systems', () => {
    const bom = generateAiBom({ aiSystem: baseAiSystem, annexIv: null });
    expect(bom.models).toHaveLength(1);
    expect(bom.models[0].name).toBe('Resume Screener');
    expect(bom.models[0].isGpai).toBe(false);
  });

  it('propagates GPAI flags when present', () => {
    const bom = generateAiBom({
      aiSystem: {
        ...baseAiSystem,
        isGpaiModel: true,
        gpaiHasSystemicRisk: true,
        gpaiEstimatedFlops: '>10^25',
        gpaiModelCardUrl: 'https://example.com/card.md',
      },
      annexIv: null,
    });
    expect(bom.models[0].isGpai).toBe(true);
    expect(bom.models[0].hasSystemicRisk).toBe(true);
    expect(bom.models[0].estimatedFlops).toBe('>10^25');
    expect(bom.models[0].modelCardUrl).toBe('https://example.com/card.md');
  });

  it('pulls third-party dependencies from Annex IV §2 when present', () => {
    const bom = generateAiBom({
      aiSystem: baseAiSystem,
      annexIv: {
        version: 3,
        generalDescription: null,
        detailedDescription: {
          thirdPartyTools: [
            { name: 'PyTorch', version: '2.1', purpose: 'training' },
            { name: 'Hugging Face Transformers', purpose: 'inference' },
          ],
        },
        gitRepoUrl: 'https://github.com/acme/resume-screener',
        gitCommitSha: 'abc123',
      },
    });
    expect(bom.dependencies).toHaveLength(2);
    expect(bom.dependencies[0]).toEqual({
      name: 'PyTorch',
      version: '2.1',
      purpose: 'training',
    });
    expect(bom.sourceCode.repositoryUrl).toBe(
      'https://github.com/acme/resume-screener',
    );
    expect(bom.sourceCode.commitSha).toBe('abc123');
    expect(bom.annexIvVersion).toBe(3);
  });

  it('returns empty arrays for dependencies / datasets when Annex IV is absent', () => {
    const bom = generateAiBom({ aiSystem: baseAiSystem, annexIv: null });
    expect(bom.dependencies).toEqual([]);
    expect(bom.datasets).toEqual([]);
    expect(bom.sourceCode.repositoryUrl).toBeNull();
    expect(bom.annexIvVersion).toBeNull();
  });

  it('prefers AiSystem.provider over Annex IV §1 providerName for the provider name', () => {
    const bom = generateAiBom({
      aiSystem: { ...baseAiSystem, provider: 'Acme Inc.' },
      annexIv: {
        version: 1,
        generalDescription: { providerName: 'Different Provider' },
        detailedDescription: null,
        gitRepoUrl: null,
        gitCommitSha: null,
      },
    });
    expect(bom.provider.name).toBe('Acme Inc.');
  });

  it('falls back to Annex IV §1 providerName when AiSystem.provider is null', () => {
    const bom = generateAiBom({
      aiSystem: { ...baseAiSystem, provider: null },
      annexIv: {
        version: 1,
        generalDescription: { providerName: 'Annex IV Provider' },
        detailedDescription: null,
        gitRepoUrl: null,
        gitCommitSha: null,
      },
    });
    expect(bom.provider.name).toBe('Annex IV Provider');
  });
});
