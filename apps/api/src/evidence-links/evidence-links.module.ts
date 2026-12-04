import { Module } from '@nestjs/common';
import { AuthModule } from '@/auth/auth.module';
import { EvidenceLinksController } from './evidence-links.controller';
import { EvidenceLinksService } from './evidence-links.service';

@Module({
  imports: [AuthModule],
  controllers: [EvidenceLinksController],
  providers: [EvidenceLinksService],
  exports: [EvidenceLinksService],
})
export class EvidenceLinksModule {}
