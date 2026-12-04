import { Test } from '@nestjs/testing';
import { PlatformAdminGuard } from '../../auth/platform-admin.guard';
import { DynamicIntegrationsController } from './dynamic-integrations.controller';
import { DynamicIntegrationRepository } from '../repositories/dynamic-integration.repository';
import { DynamicCheckRepository } from '../repositories/dynamic-check.repository';
import { ProviderRepository } from '../repositories/provider.repository';
import { CheckRunRepository } from '../repositories/check-run.repository';
import { DynamicManifestLoaderService } from '../services/dynamic-manifest-loader.service';

jest.mock('@matproof/db', () => ({ db: {} }));

/**
 * The versioning spec injects mocks, so it proves the controller's constructor
 * signature but not the module's provider list. This spec wires the real classes
 * exactly as integration-platform.module.ts does. A missing provider or a bad
 * injection token fails compile() here instead of at boot in production.
 */
describe('DynamicIntegrationsController — dependency wiring', () => {
  it('resolves every dependency from the real provider classes', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DynamicIntegrationsController],
      providers: [
        DynamicIntegrationRepository,
        DynamicCheckRepository,
        ProviderRepository,
        CheckRunRepository,
        DynamicManifestLoaderService,
      ],
    })
      .overrideGuard(PlatformAdminGuard)
      .useValue({ canActivate: () => true })
      .compile();

    expect(moduleRef.get(DynamicIntegrationsController)).toBeInstanceOf(
      DynamicIntegrationsController,
    );
    expect(moduleRef.get(DynamicManifestLoaderService)).toBeInstanceOf(
      DynamicManifestLoaderService,
    );
  });

  it('registers the loader as an OnModuleInit hook', () => {
    // The loader pushes DB rows into the registry at boot. If this method is ever
    // renamed or dropped, dynamic integrations silently stop loading.
    expect(typeof DynamicManifestLoaderService.prototype.onModuleInit).toBe('function');
  });
});
