import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditReportsController } from './audit-reports.controller';
import { AuditReportsService } from './audit-reports.service';

@Module({
  imports: [AuthModule],
  controllers: [AuditReportsController],
  providers: [AuditReportsService],
  exports: [AuditReportsService],
})
export class AuditReportsModule {}
