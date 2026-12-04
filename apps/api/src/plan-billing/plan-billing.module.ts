import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlanBillingController } from './plan-billing.controller';
import { PlanBillingService } from './plan-billing.service';

@Module({
  imports: [AuthModule],
  controllers: [PlanBillingController],
  providers: [PlanBillingService],
  exports: [PlanBillingService],
})
export class PlanBillingModule {}
