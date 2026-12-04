import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FriaController } from './fria.controller';
import { FriaService } from './fria.service';

@Module({
  imports: [AuthModule],
  controllers: [FriaController],
  providers: [FriaService],
  exports: [FriaService],
})
export class FriaModule {}
