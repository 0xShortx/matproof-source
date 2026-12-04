import { Module } from '@nestjs/common';
import { CloudSecurityController } from './cloud-security.controller';
import { CloudSecurityService } from './cloud-security.service';
import { GCPSecurityService } from './providers/gcp-security.service';
import { AWSSecurityService } from './providers/aws-security.service';
import { AzureSecurityService } from './providers/azure-security.service';
import { ScalewaySecurityService } from './providers/scaleway-security.service';
import { IntegrationPlatformModule } from '../integration-platform/integration-platform.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule, IntegrationPlatformModule],
  controllers: [CloudSecurityController],
  providers: [
    CloudSecurityService,
    GCPSecurityService,
    AWSSecurityService,
    AzureSecurityService,
    ScalewaySecurityService,
  ],
  exports: [CloudSecurityService],
})
export class CloudSecurityModule {}
