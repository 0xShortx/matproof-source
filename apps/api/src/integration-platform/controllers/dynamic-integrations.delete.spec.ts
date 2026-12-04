import { Test } from '@nestjs/testing';
import { PlatformAdminGuard } from '../../auth/platform-admin.guard';
import { DynamicIntegrationsController } from './dynamic-integrations.controller';
import { DynamicIntegrationRepository } from '../repositories/dynamic-integration.repository';
import { DynamicCheckRepository } from '../repositories/dynamic-check.repository';
import { ProviderRepository } from '../repositories/provider.repository';
import { CheckRunRepository } from '../repositories/check-run.repository';
import { DynamicManifestLoaderService } from '../services/dynamic-manifest-loader.service';

jest.mock('@matproof/db', () => ({ db: {} }));
jest.mock('@matproof/integration-platform', () => ({
  validateIntegrationDefinition: jest.fn(),
  SyncDefinitionSchema: { parse: jest.fn() },
}));

/**
 * Creating a dynamic integration upserts an IntegrationProvider row. Deleting it
 * used to leave that row behind, ACTIVE, with no manifest to back it — found in
 * production after deleting a test integration.
 */
describe('DynamicIntegrationsController — delete', () => {
  const dynamicIntegrationRepo = {
    findById: jest.fn(),
    delete: jest.fn(),
  };
  const providerRepo = { setActive: jest.fn() };
  const loaderService = { invalidateCache: jest.fn() };

  let controller: DynamicIntegrationsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    dynamicIntegrationRepo.findById.mockResolvedValue({ id: 'din_1', slug: 'test-vendor' });
    dynamicIntegrationRepo.delete.mockResolvedValue(undefined);
    providerRepo.setActive.mockResolvedValue({});
    loaderService.invalidateCache.mockResolvedValue(undefined);

    const moduleRef = await Test.createTestingModule({
      controllers: [DynamicIntegrationsController],
      providers: [
        { provide: DynamicIntegrationRepository, useValue: dynamicIntegrationRepo },
        { provide: DynamicCheckRepository, useValue: {} },
        { provide: ProviderRepository, useValue: providerRepo },
        { provide: CheckRunRepository, useValue: {} },
        { provide: DynamicManifestLoaderService, useValue: loaderService },
      ],
    })
      .overrideGuard(PlatformAdminGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(DynamicIntegrationsController);
  });

  it('retires the provider row so no active provider is left without a manifest', async () => {
    const result = await controller.remove('din_1');

    expect(providerRepo.setActive).toHaveBeenCalledWith('test-vendor', false);
    expect(result).toEqual({ success: true, providerRetired: true });
  });

  it('refreshes the registry after deleting', async () => {
    await controller.remove('din_1');

    expect(loaderService.invalidateCache).toHaveBeenCalled();
  });

  it('still deletes when the provider row cannot be retired', async () => {
    providerRepo.setActive.mockRejectedValue(new Error('no such provider'));

    const result = await controller.remove('din_1');

    expect(dynamicIntegrationRepo.delete).toHaveBeenCalledWith('din_1');
    expect(result).toEqual({ success: true, providerRetired: false });
  });

  it('404s for an integration that does not exist', async () => {
    dynamicIntegrationRepo.findById.mockResolvedValue(null);

    await expect(controller.remove('nope')).rejects.toThrow();
    expect(providerRepo.setActive).not.toHaveBeenCalled();
  });
});
