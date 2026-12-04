import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { Public } from '../auth/public.decorator';
import { EvidenceBundlesService } from './evidence-bundles.service';

class VerifyBundleDto {
  @IsString()
  @Matches(/^sha256:[0-9a-f]{64}$/, {
    message: 'bundleDigest must look like "sha256:<64 lowercase hex chars>"',
  })
  bundleDigest: string;
}

@ApiTags('Evidence Bundles')
/**
 * Confirms that Matproof issued a Sealed Evidence Bundle.
 *
 * Deliberately @Public: the caller is an auditor or a customer's customer who
 * holds a bundle and has no Matproof account. Nothing authenticates them and
 * nothing needs to — the request carries only a SHA-256 digest, and the reply
 * says whether we issued it. The evidence never leaves the caller's machine.
 *
 * Two abuse controls apply. The digest is matched exactly against a unique
 * column, so it cannot be used to enumerate anything; guessing one is a
 * 256-bit search. The organisation name is returned only when that
 * organisation already runs a published trust portal, so the endpoint cannot
 * be turned into a customer list. Throttled tighter than the global default.
 */
@Public()
@Controller({ path: 'evidence-bundles', version: '1' })
export class EvidenceBundlesController {
  constructor(private readonly service: EvidenceBundlesService) {}

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Check whether Matproof issued a bundle digest' })
  @ApiResponse({ status: 200, description: 'Verification result' })
  async verify(@Body() dto: VerifyBundleDto) {
    return this.service.verifyByDigest(dto.bundleDigest);
  }
}
