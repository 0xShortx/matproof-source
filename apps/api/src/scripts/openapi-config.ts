import { DocumentBuilder } from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';

/**
 * Path prefixes that exist but are not part of the published API.
 *
 * The route table and the published surface are not the same thing. Internal
 * endpoints are called by our own jobs, carry no compatibility promise, and
 * describing them publicly invites integrations we would then have to keep
 * working.
 */
export const PRIVATE_PATH_PATTERNS = [
  // Called by our own jobs. No compatibility promise.
  /\/internal\//,
  // Not a REST resource. Documented as an MCP server instead.
  /\/mcp(\/|$)/,
  // Matproof staff only.
  /^\/v1\/admin\//,
  // The internal authoring tool behind editor.matproof.com, not a customer API.
  /^\/v1\/framework-editor\//,
  // Stripe posts here. No API consumer calls it, and describing a webhook
  // receiver publicly helps nobody who is meant to use it.
  /^\/v1\/stripe\/webhook/,
];

export function buildOpenApiConfig() {
  return (
    new DocumentBuilder()
      .setTitle('Matproof API')
      .setDescription(
        'The Matproof compliance platform API. Frameworks and their requirements, controls, policies, tasks, vendors, risks, evidence and findings. Authenticate with an organisation API key, or with OAuth 2.0 for per-user access.',
      )
      .setVersion('1.0')
      .setContact(
        'Matproof',
        'https://matproof.com/developers',
        'malte@matproof.com',
      )
      .setTermsOfService('https://matproof.com/terms')
      .addServer('https://api.matproof.com', 'Production')
      .addServer('http://localhost:3333', 'Local')
      .addApiKey(
        {
          type: 'apiKey',
          name: 'X-API-Key',
          in: 'header',
          description:
            'Organisation API key. Generate one in the app under Settings, then API keys. Keys are stored hashed, so the plaintext is shown once.',
        },
        'apikey',
      )
      // Per-user access. The authorization server is app.matproof.com and
      // publishes RFC 8414 metadata; the API publishes RFC 9728
      // protected-resource metadata. Dynamic client registration and PKCE S256
      // are supported.
      .addOAuth2(
        {
          type: 'oauth2',
          description:
            'Per-user OAuth 2.0. Discovery: https://app.matproof.com/.well-known/oauth-authorization-server',
          flows: {
            authorizationCode: {
              authorizationUrl:
                'https://app.matproof.com/api/auth/mcp/authorize',
              tokenUrl: 'https://app.matproof.com/api/auth/mcp/token',
              refreshUrl: 'https://app.matproof.com/api/auth/mcp/token',
              scopes: {},
            },
          },
        },
        'oauth2',
      )
      .build()
  );
}

/** Drop the paths that exist but are not published. Returns a new document. */
export function stripPrivatePaths(document: OpenAPIObject): OpenAPIObject {
  const paths: OpenAPIObject['paths'] = {};
  for (const [route, item] of Object.entries(document.paths)) {
    if (PRIVATE_PATH_PATTERNS.some((pattern) => pattern.test(route))) continue;
    paths[route] = item;
  }
  return { ...document, paths };
}
