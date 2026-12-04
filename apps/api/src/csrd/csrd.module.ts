import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CsrdController } from './csrd.controller';
import { CsrdPortalController } from './csrd-portal.controller';
import { CsrdOwnController } from './csrd-own.controller';
import { CsrdService } from './csrd.service';
import { CsrdOwnService } from './csrd-own.service';

@Module({
  imports: [AuthModule],
  controllers: [CsrdController, CsrdPortalController, CsrdOwnController],
  providers: [CsrdService, CsrdOwnService],
  exports: [CsrdService, CsrdOwnService],
})
export class CsrdModule {}
