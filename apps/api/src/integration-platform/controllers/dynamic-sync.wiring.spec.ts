import { Test } from '@nestjs/testing';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { PermissionGuard } from '../../auth/permission.guard';
import { DynamicSyncController } from './dynamic-sync.controller';
import { ConnectionRepository } from '../repositories/connection.repository';
import { CheckRunRepository } from '../repositories/check-run.repository';
import { DynamicIntegrationRepository } from '../repositories/dynamic-integration.repository';
import { CredentialVaultService } from '../services/credential-vault.service';
import { OAuthCredentialsService } from '../services/oauth-credentials.service';
import { GenericEmployeeSyncService } from '../services/generic-employee-sync.service';
import { GenericDeviceSyncService } from '../services/generic-device-sync.service';

jest.mock('@matproof/db', () => ({ db: {} }));
// @matproof/auth resolves to permissions.ts, whose first line imports
// better-auth/plugins/access. GenericEmployeeSyncService wants one constant from it.
jest.mock('@matproof/auth', () => ({ BUILT_IN_ROLE_PERMISSIONS: {} }));
// House convention: stub the guard modules. HybridAuthGuard imports auth.server.ts,
// which pulls better-auth, and better-auth ships ESM that ts-jest does not transform.
// Same pattern as fria.controller.spec.ts. This spec checks DI, not authentication.
jest.mock('../../auth/hybrid-auth.guard', () => ({
  HybridAuthGuard: class MockHybridAuthGuard {
    canActivate() {
      return true;
    }
  },
}));
jest.mock('../../auth/permission.guard', () => ({
  PermissionGuard: class MockPermissionGuard {
    canActivate() {
      return true;
    }
  },
}));

/**
 * This controller was extracted from upstream's sync.controller.ts, so its seven
 * constructor dependencies are easy to get wrong. compile() fails here rather
 * than at boot if the module's provider list drifts from what it injects.
 */
describe('DynamicSyncController — dependency wiring', () => {
  it('resolves every dependency', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DynamicSyncController],
      providers: [
        ConnectionRepository,
        CheckRunRepository,
        DynamicIntegrationRepository,
        GenericEmployeeSyncService,
        GenericDeviceSyncService,
        { provide: CredentialVaultService, useValue: {} },
        { provide: OAuthCredentialsService, useValue: {} },
      ],
    })
      .overrideGuard(HybridAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    expect(moduleRef.get(DynamicSyncController)).toBeInstanceOf(DynamicSyncController);
  });

  it('exposes the three sync routes the frontend calls', () => {
    const proto = DynamicSyncController.prototype as unknown as Record<string, unknown>;

    expect(typeof proto.getAvailableSyncProviders).toBe('function');
    expect(typeof proto.syncDynamicProviderEmployees).toBe('function');
    expect(typeof proto.syncDynamicProviderDevices).toBe('function');
  });
});
