import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditDashboardController } from './audit-dashboard.controller';
import { AuditDashboardService } from './audit-dashboard.service';

@Module({
  imports: [AuthModule],
  controllers: [AuditDashboardController],
  providers: [AuditDashboardService],
})
export class AuditDashboardModule {}
