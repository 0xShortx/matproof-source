import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OAuthController } from './controllers/oauth.controller';
import { OAuthAppsController } from './controllers/oauth-apps.controller';
import { ConnectionsController } from './controllers/connections.controller';
import { AdminIntegrationsController } from './controllers/admin-integrations.controller';
import { ChecksController } from './controllers/checks.controller';
import { VariablesController } from './controllers/variables.controller';
import { TaskIntegrationsController } from './controllers/task-integrations.controller';
import { WebhookController } from './controllers/webhook.controller';
import { SyncController } from './controllers/sync.controller';
import { OAuthErrorsController } from './controllers/oauth-errors.controller';
import { InternalIntegrationDebugController } from './controllers/internal-integration-debug.controller';
import { IntegrationSelfHealService } from './services/integration-selfheal.service';
import { CredentialVaultService } from './services/credential-vault.service';
import { ConnectionService } from './services/connection.service';
import { OAuthCredentialsService } from './services/oauth-credentials.service';
import { AutoCheckRunnerService } from './services/auto-check-runner.service';
import { ConnectionAuthTeardownService } from './services/connection-auth-teardown.service';
import { OAuthTokenRevocationService } from './services/oauth-token-revocation.service';
import { ProviderRepository } from './repositories/provider.repository';
import { ConnectionRepository } from './repositories/connection.repository';
import { CredentialRepository } from './repositories/credential.repository';
import { OAuthStateRepository } from './repositories/oauth-state.repository';
import { OAuthAppRepository } from './repositories/oauth-app.repository';
import { PlatformCredentialRepository } from './repositories/platform-credential.repository';
import { CheckRunRepository } from './repositories/check-run.repository';
import { AiAgentCredentialRepository } from './repositories/ai-agent-credential.repository';
import { AiAgentCredentialsController } from './controllers/ai-agent-credentials.controller';
import { DynamicIntegrationsController } from './controllers/dynamic-integrations.controller';
import { DynamicIntegrationRepository } from './repositories/dynamic-integration.repository';
import { DynamicCheckRepository } from './repositories/dynamic-check.repository';
import { DynamicManifestLoaderService } from './services/dynamic-manifest-loader.service';
import { DynamicSyncController } from './controllers/dynamic-sync.controller';
import { GenericEmployeeSyncService } from './services/generic-employee-sync.service';
import { GenericDeviceSyncService } from './services/generic-device-sync.service';
import { TaskIntegrationChecksService } from './services/task-integration-checks.service';

@Module({
  imports: [AuthModule],
  controllers: [
    OAuthController,
    OAuthAppsController,
    ConnectionsController,
    AdminIntegrationsController,
    ChecksController,
    VariablesController,
    TaskIntegrationsController,
    WebhookController,
    SyncController,
    AiAgentCredentialsController,
    OAuthErrorsController,
    InternalIntegrationDebugController,
    DynamicIntegrationsController,
    DynamicSyncController,
  ],
  providers: [
    // Services
    CredentialVaultService,
    IntegrationSelfHealService,
    ConnectionService,
    OAuthCredentialsService,
    AutoCheckRunnerService,
    OAuthTokenRevocationService,
    ConnectionAuthTeardownService,
    TaskIntegrationChecksService,
    DynamicManifestLoaderService,
    GenericEmployeeSyncService,
    GenericDeviceSyncService,
    // Repositories
    ProviderRepository,
    ConnectionRepository,
    CredentialRepository,
    OAuthStateRepository,
    OAuthAppRepository,
    PlatformCredentialRepository,
    CheckRunRepository,
    AiAgentCredentialRepository,
    DynamicIntegrationRepository,
    DynamicCheckRepository,
  ],
  exports: [
    CredentialVaultService,
    ConnectionService,
    OAuthCredentialsService,
    AutoCheckRunnerService,
    DynamicManifestLoaderService,
  ],
})
export class IntegrationPlatformModule {}
