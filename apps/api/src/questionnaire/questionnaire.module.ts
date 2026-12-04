import { Module } from '@nestjs/common';
import { QuestionnaireController } from './questionnaire.controller';
import { QuestionnaireService } from './questionnaire.service';
import { AuthModule } from '../auth/auth.module';
import { TrustPortalModule } from '../trust-portal/trust-portal.module';

@Module({
  // HybridAuthGuard injects ApiKeyService, so any module whose controller is
  // guarded must import AuthModule or the app fails to boot.
  imports: [AuthModule, TrustPortalModule],
  controllers: [QuestionnaireController],
  providers: [QuestionnaireService],
})
export class QuestionnaireModule {}
