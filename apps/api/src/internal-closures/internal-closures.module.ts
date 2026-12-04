import { Module } from '@nestjs/common';
import { StripeModule } from '../stripe/stripe.module';
import { InternalClosuresController } from './internal-closures.controller';
import { InternalClosuresService } from './internal-closures.service';

@Module({
  imports: [StripeModule],
  controllers: [InternalClosuresController],
  providers: [InternalClosuresService],
})
export class InternalClosuresModule {}
