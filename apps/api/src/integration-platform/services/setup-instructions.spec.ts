import { convertDynamicIntegration } from './dynamic-manifest-builder';

/**
 * The connect dialog reads `manifest.setupInstructions` off the top level.
 * Every authored definition writes the text inside `authConfig.config`, because
 * that is the thing it describes.
 *
 * Nothing bridged the two, so the instructions block in
 * `ConnectIntegrationDialog` had never rendered for any integration. A customer
 * connecting Cloudflare or Hetzner saw a box labelled "API Key" and no way to
 * know which of the vendor's token types to create, or which permissions it
 * needed.
 */

function integration(authConfig: unknown) {
  return {
    slug: 'fixture',
    name: 'Fixture',
    description: 'fixture',
    category: 'Cloud',
    logoUrl: "https://img.logo.dev/example.test",
    docsUrl: null,
    baseUrl: 'https://api.example.test',
    defaultHeaders: null,
    authConfig,
    capabilities: ['checks'],
    supportsMultipleConnections: false,
    services: null,
    syncDefinition: null,
    isActive: true,
    isVerified: false,
    checks: [],
  } as unknown as Parameters<typeof convertDynamicIntegration>[0];
}

const INSTRUCTIONS =
  '1. Open Hetzner Cloud Console.\n2. Security, then API tokens.\n3. Read permission is enough.';

describe('setup instructions reaching the connect dialog', () => {
  it('lifts api_key instructions to where the dialog reads them', () => {
    const manifest = convertDynamicIntegration(
      integration({
        type: 'api_key',
        config: {
          in: 'header',
          name: 'Authorization',
          prefix: 'Bearer ',
          setupInstructions: INSTRUCTIONS,
        },
      }),
    );

    expect(manifest.setupInstructions).toBe(INSTRUCTIONS);
  });

  it('lifts basic auth instructions too', () => {
    const manifest = convertDynamicIntegration(
      integration({
        type: 'basic',
        config: {
          usernameField: 'email',
          passwordField: 'api_token',
          setupInstructions: INSTRUCTIONS,
        },
      }),
    );

    expect(manifest.setupInstructions).toBe(INSTRUCTIONS);
  });

  it('leaves it undefined when the author wrote none', () => {
    const manifest = convertDynamicIntegration(
      integration({
        type: 'api_key',
        config: { in: 'header', name: 'Authorization' },
      }),
    );

    expect(manifest.setupInstructions).toBeUndefined();
  });

  it('ignores a non-string, rather than rendering an object', () => {
    const manifest = convertDynamicIntegration(
      integration({
        type: 'api_key',
        config: {
          in: 'header',
          name: 'Authorization',
          setupInstructions: { steps: ['one', 'two'] },
        },
      }),
    );

    expect(manifest.setupInstructions).toBeUndefined();
  });

  it('survives an auth config with no config object at all', () => {
    const manifest = convertDynamicIntegration(integration({ type: 'api_key' }));

    expect(manifest.setupInstructions).toBeUndefined();
  });
});
