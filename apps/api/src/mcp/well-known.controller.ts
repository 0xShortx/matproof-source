import { Controller, Get, Header, Req, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../auth/public.decorator';

/**
 * OAuth 2.0 Protected Resource Metadata (RFC 9728) for the hosted MCP server.
 *
 * The MCP resource server is this API (api.matproof.com); the authorization
 * server is the app (app.matproof.com) where the better-auth mcp() issuer runs.
 * `mcp-remote` hits POST /v1/mcp unauthenticated, gets a 401 whose
 * WWW-Authenticate points here, then follows `authorization_servers` to the AS.
 *
 * VERSION_NEUTRAL + the '.well-known' path keep this at the true origin root
 * (no /v1 prefix from URI versioning). @Public so the guard doesn't gate it.
 */
@ApiExcludeController()
@Controller({ path: '.well-known', version: VERSION_NEUTRAL })
export class WellKnownController {
  @Public()
  @Get('oauth-protected-resource')
  @Header('Access-Control-Allow-Origin', '*')
  @Header('Cache-Control', 'public, max-age=3600')
  protectedResource(@Req() req: Request) {
    // Resource = this API's own origin (staging-api / api), derived from the
    // request host so it is correct per environment. Authorization server = the
    // app's better-auth origin.
    const host = req.headers.host ?? 'api.matproof.com';
    const resource = `https://${host}`;
    const authorizationServer =
      process.env.BETTER_AUTH_URL ?? 'https://app.matproof.com';
    return {
      resource,
      authorization_servers: [authorizationServer],
      bearer_methods_supported: ['header'],
      resource_documentation: `${resource}/v1/mcp`,
    };
  }
}
