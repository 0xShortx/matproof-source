import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module';
import { AuthModule } from '../auth/auth.module';
import { SignaturesModule } from '../signatures/signatures.module';
import { AiSystemsController } from './ai-systems.controller';
import { AiSystemsService } from './ai-systems.service';
import { ChangeLedgerService } from './change-ledger.service';

@Module({
  imports: [AuthModule, AttachmentsModule, SignaturesModule],
  controllers: [AiSystemsController],
  providers: [AiSystemsService, ChangeLedgerService],
  exports: [AiSystemsService, ChangeLedgerService],
})
export class AiSystemsModule {}
