import { Module } from '@nestjs/common';
import { AdminDemoAccessController } from './admin-demo-access.controller';
import { AdminDemoAccessService } from './admin-demo-access.service';

@Module({
  controllers: [AdminDemoAccessController],
  providers: [AdminDemoAccessService],
})
export class AdminDemoAccessModule {}
