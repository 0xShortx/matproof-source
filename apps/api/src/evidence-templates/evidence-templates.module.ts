import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EvidenceTemplatesController } from './evidence-templates.controller';

@Module({
  // HybridAuthGuard injects ApiKeyService, so any module whose controller is
  // guarded must import AuthModule or the app fails to boot.
  imports: [AuthModule],
  controllers: [EvidenceTemplatesController],
})
export class EvidenceTemplatesModule {}
