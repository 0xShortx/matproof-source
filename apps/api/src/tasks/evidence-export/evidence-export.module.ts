import { Module, forwardRef } from '@nestjs/common';
import { AttachmentsModule } from '../../attachments/attachments.module';
import { AuthModule } from '../../auth/auth.module';
import { EvidenceBundlesModule } from '../../evidence-bundles/evidence-bundles.module';
import { PolicyPdfRendererService } from '../../trust-portal/policy-pdf-renderer.service';
import { EvidenceArtifactsService } from './evidence-artifacts.service';
import { EvidenceExportDeliveryService } from './evidence-export-delivery.service';
import { InternalEvidenceExportController } from './internal-evidence-export.controller';
import { TasksModule } from '../tasks.module';
import { EvidenceExportService } from './evidence-export.service';
import {
  EvidenceExportController,
  AuditorEvidenceExportController,
} from './evidence-export.controller';

@Module({
  imports: [
    AuthModule,
    AttachmentsModule,
    EvidenceBundlesModule,
    forwardRef(() => TasksModule),
  ],
  controllers: [
    EvidenceExportController,
    AuditorEvidenceExportController,
    InternalEvidenceExportController,
  ],
  providers: [
    EvidenceExportService,
    EvidenceArtifactsService,
    EvidenceExportDeliveryService,
    // Reused from the trust portal, which already renders policies to PDF.
    PolicyPdfRendererService,
  ],
  exports: [EvidenceExportService],
})
export class EvidenceExportModule {}
