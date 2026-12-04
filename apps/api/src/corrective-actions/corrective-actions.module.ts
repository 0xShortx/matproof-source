import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NovuService } from '../notifications/novu.service';
import { CAPAuditService } from './cap-audit.service';
import { CAPNotifierService } from './cap-notifier.service';
import { CorrectiveActionsController } from './corrective-actions.controller';
import { CorrectiveActionsService } from './corrective-actions.service';

@Module({
  imports: [AuthModule],
  controllers: [CorrectiveActionsController],
  providers: [
    CorrectiveActionsService,
    CAPAuditService,
    CAPNotifierService,
    NovuService,
  ],
  exports: [CorrectiveActionsService],
})
export class CorrectiveActionsModule {}
