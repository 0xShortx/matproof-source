import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { InternalTokenGuard } from '../auth/internal-token.guard';
import { InternalClosuresService } from './internal-closures.service';

class ProcessDailyDto {
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}

@ApiTags('Internal - Account Closures')
@Controller({ path: 'internal/closures', version: '1' })
@UseGuards(InternalTokenGuard)
@ApiHeader({
  name: 'X-Internal-Token',
  description: 'Internal service token (required in production)',
  required: false,
})
export class InternalClosuresController {
  constructor(private readonly closuresService: InternalClosuresService) {}

  @Post('process-daily')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Process due closures + send reminder emails. Called by daily cron on matproof-prod.',
  })
  @ApiResponse({ status: 200, description: 'Processing summary' })
  async processDaily(@Body() body: ProcessDailyDto) {
    return this.closuresService.processDaily({ dryRun: body.dryRun });
  }
}
