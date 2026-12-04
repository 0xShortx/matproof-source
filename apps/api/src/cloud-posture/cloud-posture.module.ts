import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IntegrationPlatformModule } from '../integration-platform/integration-platform.module';
import { CloudPostureController } from './cloud-posture.controller';
import { CloudPostureService } from './cloud-posture.service';

@Module({
  imports: [AuthModule, IntegrationPlatformModule],
  controllers: [CloudPostureController],
  providers: [CloudPostureService],
  exports: [CloudPostureService],
})
export class CloudPostureModule {}
