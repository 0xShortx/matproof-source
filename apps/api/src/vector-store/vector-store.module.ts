import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { VectorStoreController } from './vector-store.controller';
import { VectorStoreService } from './vector-store.service';

@Module({
  imports: [AuthModule],
  controllers: [VectorStoreController],
  providers: [VectorStoreService],
  exports: [VectorStoreService],
})
export class VectorStoreModule {}
