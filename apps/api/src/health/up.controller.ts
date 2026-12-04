import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';

@Controller({ path: 'up', version: VERSION_NEUTRAL })
export class UpController {
  @Get()
  @ApiOperation({
    summary: 'Health check',
    description:
      'Returns 200 while the API is serving. Used by the deployment proxy to decide whether a container is ready for traffic.',
  })
  up() {
    return { status: 'ok' };
  }
}
