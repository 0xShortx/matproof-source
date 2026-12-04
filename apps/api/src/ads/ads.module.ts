import { Module } from '@nestjs/common';
import { InternalAdsConversionsController } from './internal-ads-conversions.controller';

@Module({
  controllers: [InternalAdsConversionsController],
})
export class AdsModule {}
