import { auth } from '@/utils/auth';
import { oAuthDiscoveryMetadata } from 'better-auth/plugins';

/**
 * OAuth 2.0 Authorization Server Metadata (RFC 8414) for the hosted MCP OAuth
 * flow. The MCP resource server (api.matproof.com) points `mcp-remote` here via
 * its protected-resource metadata; better-auth's mcp() plugin (registered in
 * utils/auth.ts) backs the authorize/token/register endpoints this advertises.
 *
 * Lives outside [locale] and its path contains a dot ('.well-known'), so the
 * i18n middleware matcher (…|.*\..*|…) already skips it — no locale rewrite.
 */
export const GET = oAuthDiscoveryMetadata(auth);
