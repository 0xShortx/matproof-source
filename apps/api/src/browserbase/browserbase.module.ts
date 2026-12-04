import { Module } from '@nestjs/common';
import { BrowserAuthProfilesController } from './browser-auth-profiles.controller';
import { BrowserAuthProfileService } from './browser-auth-profile.service';
import { BrowserbaseController } from './browserbase.controller';
import { BrowserbaseService } from './browserbase.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [BrowserbaseController, BrowserAuthProfilesController],
  providers: [BrowserbaseService, BrowserAuthProfileService],
  exports: [BrowserbaseService, BrowserAuthProfileService],
})
export class BrowserbaseModule {}
