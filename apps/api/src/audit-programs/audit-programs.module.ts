import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditProgramsController } from './audit-programs.controller';
import { AuditProgramsService } from './audit-programs.service';

@Module({
  imports: [AuthModule],
  controllers: [AuditProgramsController],
  providers: [AuditProgramsService],
  exports: [AuditProgramsService],
})
export class AuditProgramsModule {}
