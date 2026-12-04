import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { InternalTokenGuard } from '../auth/internal-token.guard';
import { Public } from '../auth/public.decorator';
import { DemoSandboxService } from './demo-sandbox.service';

class CreateDemoSandboxDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  /** Visitor IP as seen by the app (x-forwarded-for). Used for rate limiting. */
  @IsString()
  @MaxLength(100)
  ip!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  userAgent?: string;

  /** User id of the browser's current Better Auth session, resolved server-side by the app. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  currentUserId?: string;

  @IsOptional()
  @IsIn(['en', 'de', 'fr', 'es', 'nl', 'it'])
  locale?: string;
}

/**
 * POST /v1/demo-sandbox — create (or reuse) a personal demo sandbox.
 *
 * @Public(): no user session is required — the visitor has none yet.
 * What authenticates the call instead is InternalTokenGuard: only the app's
 * /demo server action (holding INTERNAL_API_TOKEN) may call it, which is why
 * the API can trust the forwarded `ip` and `currentUserId`. Visitors never
 * reach this endpoint directly. Rate limits (3/h per IP, 3/day per email)
 * live in the service.
 */
@Public()
@ApiExcludeController()
@Controller({ path: 'demo-sandbox', version: '1' })
@UseGuards(InternalTokenGuard)
export class DemoSandboxController {
  constructor(private readonly demoSandboxService: DemoSandboxService) {}

  @Post()
  @HttpCode(201)
  async create(@Body() body: CreateDemoSandboxDto) {
    return this.demoSandboxService.createSandbox(body);
  }
}
