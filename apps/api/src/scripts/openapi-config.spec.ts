import { buildOpenApiConfig, stripPrivatePaths } from './openapi-config';
import type { OpenAPIObject } from '@nestjs/swagger';

const doc = (paths: string[]): OpenAPIObject =>
  ({
    openapi: '3.0.0',
    info: { title: 't', version: '1' },
    paths: Object.fromEntries(paths.map((p) => [p, { get: {} }])),
  }) as unknown as OpenAPIObject;

describe('openapi config', () => {
  it('declares both ways to authenticate', () => {
    const schemes = buildOpenApiConfig().components?.securitySchemes ?? {};
    expect(Object.keys(schemes).sort()).toEqual(['apikey', 'oauth2']);
    expect(schemes.apikey).toMatchObject({ type: 'apiKey', name: 'X-API-Key' });
    expect(schemes.oauth2).toMatchObject({ type: 'oauth2' });
  });

  it('names the production server first', () => {
    expect(buildOpenApiConfig().servers?.[0].url).toBe(
      'https://api.matproof.com',
    );
  });

  describe('stripPrivatePaths', () => {
    it('withholds internal endpoints wherever they sit in the path', () => {
      const result = stripPrivatePaths(
        doc([
          '/v1/controls',
          '/v1/internal/tasks/notify-status-change',
          '/v1/cloud-posture/internal/scan/{accountId}',
        ]),
      );
      expect(Object.keys(result.paths)).toEqual(['/v1/controls']);
    });

    it('withholds the MCP endpoint, which is not a REST resource', () => {
      const result = stripPrivatePaths(doc(['/v1/mcp', '/v1/vendors']));
      expect(Object.keys(result.paths)).toEqual(['/v1/vendors']);
    });

    it('withholds staff-only and internal-tool surfaces', () => {
      const result = stripPrivatePaths(
        doc([
          '/v1/admin/customers',
          '/v1/framework-editor/framework',
          '/v1/stripe/webhook',
          '/v1/controls',
        ]),
      );
      expect(Object.keys(result.paths)).toEqual(['/v1/controls']);
    });

    it('keeps the integration webhook receiver, which customers configure', () => {
      const result = stripPrivatePaths(
        doc(['/v1/integrations/webhooks/{providerSlug}/{connectionId}']),
      );
      expect(Object.keys(result.paths)).toHaveLength(1);
    });

    it('keeps a path that merely mentions the word', () => {
      const result = stripPrivatePaths(doc(['/v1/policies/internal-audit']));
      expect(Object.keys(result.paths)).toEqual([
        '/v1/policies/internal-audit',
      ]);
    });

    it('does not mutate the document it was given', () => {
      const original = doc(['/v1/internal/x', '/v1/y']);
      stripPrivatePaths(original);
      expect(Object.keys(original.paths)).toHaveLength(2);
    });
  });
});
