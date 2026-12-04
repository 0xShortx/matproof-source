import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { UpController } from './up.controller';

@Module({
  controllers: [HealthController, UpController],
})
export class HealthModule {}
