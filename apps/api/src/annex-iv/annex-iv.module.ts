import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module';
import { AuthModule } from '../auth/auth.module';
import { AiBomController, AnnexIvController } from './annex-iv.controller';
import { AnnexIvService } from './annex-iv.service';
import { GithubConnector } from './connectors/github.connector';
import { HuggingFaceConnector } from './connectors/huggingface.connector';
import { MlflowConnector } from './connectors/mlflow.connector';

@Module({
  imports: [AuthModule, AttachmentsModule],
  controllers: [AnnexIvController, AiBomController],
  providers: [
    AnnexIvService,
    HuggingFaceConnector,
    MlflowConnector,
    GithubConnector,
  ],
  exports: [AnnexIvService],
})
export class AnnexIvModule {}
