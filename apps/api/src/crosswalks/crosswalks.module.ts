import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CrosswalksController } from './crosswalks.controller';
import { CrosswalksService } from './crosswalks.service';

@Module({
  imports: [AuthModule],
  controllers: [CrosswalksController],
  providers: [CrosswalksService],
  exports: [CrosswalksService],
})
export class CrosswalksModule {}
