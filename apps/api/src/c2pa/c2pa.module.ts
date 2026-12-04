import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { C2paController } from './c2pa.controller';
import { C2paService } from './c2pa.service';

@Module({
  imports: [AuthModule],
  controllers: [C2paController],
  providers: [C2paService],
  exports: [C2paService],
})
export class C2paModule {}
