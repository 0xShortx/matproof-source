import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';
import { IncidentAuditService } from './incident-audit.service';

@Module({
  imports: [AuthModule],
  controllers: [IncidentsController],
  providers: [IncidentsService, IncidentAuditService],
  exports: [IncidentsService],
})
export class IncidentsModule {}
