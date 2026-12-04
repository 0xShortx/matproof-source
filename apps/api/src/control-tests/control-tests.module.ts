import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ControlTestsController } from './control-tests.controller';
import { ControlTestsService } from './control-tests.service';

@Module({
  imports: [AuthModule],
  controllers: [ControlTestsController],
  providers: [ControlTestsService],
  exports: [ControlTestsService],
})
export class ControlTestsModule {}
