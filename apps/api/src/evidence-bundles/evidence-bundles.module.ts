import { Module } from '@nestjs/common';
import { BundleSignerService } from './bundle-signer.service';
import { EvidenceBundlesController } from './evidence-bundles.controller';
import { EvidenceBundlesService } from './evidence-bundles.service';
import { EvidenceKeysController } from './evidence-keys.controller';

@Module({
  controllers: [EvidenceBundlesController, EvidenceKeysController],
  providers: [BundleSignerService, EvidenceBundlesService],
  exports: [BundleSignerService, EvidenceBundlesService],
})
export class EvidenceBundlesModule {}
