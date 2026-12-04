import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ShadowAiController } from './shadow-ai.controller';
import { ShadowAiService } from './shadow-ai.service';

@Module({
  imports: [AuthModule],
  controllers: [ShadowAiController],
  providers: [ShadowAiService],
  exports: [ShadowAiService],
})
export class ShadowAiModule {}
