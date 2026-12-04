import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ResilienceProgrammesController } from './resilience-programmes.controller';
import { ResilienceProgrammesService } from './resilience-programmes.service';

@Module({
  imports: [AuthModule],
  controllers: [ResilienceProgrammesController],
  providers: [ResilienceProgrammesService],
  exports: [ResilienceProgrammesService],
})
export class ResilienceProgrammesModule {}
