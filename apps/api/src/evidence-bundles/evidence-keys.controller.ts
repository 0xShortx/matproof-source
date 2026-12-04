import { Controller, Get, Header, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { BUNDLE_SPEC_URL } from './bundle-manifest.types';
import { BundleSignerService } from './bundle-signer.service';

/**
 * Public key list for Sealed Evidence Bundle signatures.
 *
 * An auditor holding a bundle resolves `signature.json.keyId` here. The list is
 * append-only: keys stay published after they expire or are revoked, because
 * removing one would make every bundle it ever signed unverifiable.
 *
 * VERSION_NEUTRAL plus the '.well-known' path keeps this at the origin root,
 * clear of the /v1 URI versioning prefix. @Public because verification must
 * work for someone who has no Matproof account.
 */
@ApiExcludeController()
@Controller({ path: '.well-known', version: VERSION_NEUTRAL })
export class EvidenceKeysController {
  constructor(private readonly signer: BundleSignerService) {}

  @Public()
  @Get('matproof-evidence-keys.json')
  @Header('Access-Control-Allow-Origin', '*')
  @Header('Cache-Control', 'public, max-age=3600')
  keys() {
    return {
      spec: BUNDLE_SPEC_URL,
      keys: this.signer.listPublicKeys(),
    };
  }
}
