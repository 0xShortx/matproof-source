import { ForbiddenException, NotFoundException } from '@nestjs/common';

const triggerMock = jest.fn();
const hasModuleMock = jest.fn();
const endpointDiscoveryMock = jest.fn();

jest.mock('@trigger.dev/sdk/v3', () => ({
  tasks: { trigger: (...a: unknown[]) => triggerMock(...a) },
}));
jest.mock('./endpoint-discovery', () => ({
  runEndpointDiscoveryForOrg: (...a: unknown[]) => endpointDiscoveryMock(...a),
}));
jest.mock('@matproof/db', () => ({
  ShadowAiSignalStatus: {
    discovered: 'discovered',
    under_review: 'under_review',
    sanctioned: 'sanctioned',
    prohibited: 'prohibited',
    ignored: 'ignored',
  },
  hasModule: (...a: unknown[]) => hasModuleMock(...a),
  db: {
    shadowAiSignal: { findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    aiSystem: { upsert: jest.fn() },
  },
}));

import { db } from '@matproof/db';
import { ShadowAiService } from './shadow-ai.service';

type MockDb = {
  shadowAiSignal: Record<string, jest.Mock>;
  aiSystem: Record<string, jest.Mock>;
};

const ORG = 'org_aaa';

describe('ShadowAiService', () => {
  let service: ShadowAiService;
  const mockDb = db as unknown as MockDb;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ShadowAiService();
    hasModuleMock.mockResolvedValue(true);
    mockDb.shadowAiSignal.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'sas_1', ...data }),
    );
  });

  const signal = (over: Record<string, unknown> = {}) => ({
    id: 'sas_1',
    organizationId: ORG,
    toolKey: 'openai-chatgpt',
    toolLabel: 'ChatGPT',
    source: 'device',
    status: 'discovered',
    ...over,
  });

  it('403s when the module is not enabled', async () => {
    hasModuleMock.mockResolvedValueOnce(false);
    await expect(service.list(ORG, {})).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('runs on-demand discovery through the entitlement gate', async () => {
    endpointDiscoveryMock.mockResolvedValueOnce({ appsClassified: 3, toolsFound: 2 });
    const res = await service.runDiscoveryNow(ORG);
    expect(endpointDiscoveryMock).toHaveBeenCalledWith(expect.anything(), ORG);
    expect(res.toolsFound).toBe(2);
  });

  it('sanction upserts an AiSystem (shadow_device), links it, and kicks classify', async () => {
    mockDb.shadowAiSignal.findFirst.mockResolvedValueOnce(signal());
    mockDb.aiSystem.upsert.mockResolvedValueOnce({
      id: 'ais_1',
      name: 'ChatGPT',
      providerType: 'third_party',
    });

    await service.triage(ORG, 'sas_1', { action: 'sanction' }, 'mem_1');

    expect(mockDb.aiSystem.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId_externalSource_externalId: {
            organizationId: ORG,
            externalSource: 'shadow_device',
            externalId: 'openai-chatgpt',
          },
        },
      }),
    );
    expect(mockDb.shadowAiSignal.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'sanctioned',
          aiSystemId: 'ais_1',
          triagedById: 'mem_1',
        }),
      }),
    );
    expect(triggerMock).toHaveBeenCalledWith(
      'ai-system-auto-classify',
      expect.objectContaining({ aiSystemId: 'ais_1', organizationId: ORG }),
    );
  });

  it('uses shadow_oauth external source for oauth-sourced signals', async () => {
    mockDb.shadowAiSignal.findFirst.mockResolvedValueOnce(signal({ source: 'oauth' }));
    mockDb.aiSystem.upsert.mockResolvedValueOnce({
      id: 'ais_2',
      name: 'ChatGPT',
      providerType: 'third_party',
    });

    await service.triage(ORG, 'sas_1', { action: 'sanction' }, 'mem_1');

    expect(mockDb.aiSystem.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId_externalSource_externalId: expect.objectContaining({
            externalSource: 'shadow_oauth',
          }),
        }),
      }),
    );
  });

  it('prohibit moves status without touching the registry', async () => {
    mockDb.shadowAiSignal.findFirst.mockResolvedValueOnce(signal());
    await service.triage(ORG, 'sas_1', { action: 'prohibit' }, 'mem_1');
    expect(mockDb.aiSystem.upsert).not.toHaveBeenCalled();
    expect(mockDb.shadowAiSignal.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'prohibited' }) }),
    );
  });

  it('404s triage on an unknown signal', async () => {
    mockDb.shadowAiSignal.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.triage(ORG, 'sas_x', { action: 'ignore' }, 'mem_1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
