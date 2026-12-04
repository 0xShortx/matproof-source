import { Injectable, Logger } from '@nestjs/common';
import { OAuthAppRepository } from '../repositories/oauth-app.repository';
import { PlatformCredentialRepository } from '../repositories/platform-credential.repository';
import {
  CredentialVaultService,
  EncryptedData,
} from './credential-vault.service';
import { getManifest, type OAuthConfig } from '@matproof/integration-platform';
import type { Prisma } from '@prisma/client';

export interface OAuthCredentials {
  clientId: string;
  clientSecret: string;
  scopes: string[];
  /** Where the credentials came from */
  source: 'organization' | 'platform';
  /** Provider-specific custom settings (e.g., Rippling app name) */
  customSettings?: Record<string, unknown>;
}

/** Providers bury a useful code inside prose, e.g. Microsoft's AADSTS7000215. */
function extractProviderErrorCode(description?: string): string | undefined {
  if (!description) return undefined;
  return /AADSTS\d+/.exec(description)?.[0];
}

export interface OAuthCredentialsAvailability {
  /** Whether credentials are available (from any source) */
  available: boolean;
  /** Whether org has custom credentials configured */
  hasOrgCredentials: boolean;
  /** Whether platform has credentials configured */
  hasPlatformCredentials: boolean;
  /** Instructions for setting up custom OAuth app (if no credentials available) */
  setupInstructions?: string;
  /** URL to create OAuth app */
  createAppUrl?: string;
}

@Injectable()
export class OAuthCredentialsService {
  private readonly logger = new Logger(OAuthCredentialsService.name);

  constructor(
    private readonly oauthAppRepository: OAuthAppRepository,
    private readonly platformCredentialRepository: PlatformCredentialRepository,
    private readonly credentialVaultService: CredentialVaultService,
  ) {}

  /**
   * Get OAuth credentials for a provider, checking org-level first, then platform-level
   */
  async getCredentials(
    providerSlug: string,
    organizationId: string,
  ): Promise<OAuthCredentials | null> {
    const manifest = getManifest(providerSlug);
    if (!manifest || manifest.auth.type !== 'oauth2') {
      return null;
    }

    const oauthConfig = manifest.auth.config;

    // 1. Check for org-level custom credentials first
    const orgCredentials = await this.getOrgCredentials(
      providerSlug,
      organizationId,
      oauthConfig,
    );
    if (orgCredentials) {
      return orgCredentials;
    }

    // 2. Fall back to platform-level credentials (from database)
    const platformCredentials = await this.getPlatformCredentials(
      providerSlug,
      oauthConfig,
    );
    if (platformCredentials) {
      return platformCredentials;
    }

    return null;
  }

  /**
   * Check what credentials are available for a provider
   */
  async checkAvailability(
    providerSlug: string,
    organizationId: string,
  ): Promise<OAuthCredentialsAvailability> {
    const manifest = getManifest(providerSlug);
    if (!manifest || manifest.auth.type !== 'oauth2') {
      return {
        available: false,
        hasOrgCredentials: false,
        hasPlatformCredentials: false,
      };
    }

    const oauthConfig = manifest.auth.config;

    // Check org credentials
    const orgApp = await this.oauthAppRepository.findActiveByProviderAndOrg(
      providerSlug,
      organizationId,
    );
    const hasOrgCredentials = !!orgApp;

    // Check platform credentials (from database)
    const platformCred =
      await this.platformCredentialRepository.findActiveByProviderSlug(
        providerSlug,
      );
    const hasPlatformCredentials = !!platformCred;

    return {
      available: hasOrgCredentials || hasPlatformCredentials,
      hasOrgCredentials,
      hasPlatformCredentials,
      setupInstructions: oauthConfig.setupInstructions,
      createAppUrl: oauthConfig.createAppUrl,
    };
  }

  /**
   * Ask the provider whether the stored client id and secret are the real ones.
   *
   * Saving credentials has always reported success the moment the row was
   * written, which says nothing about whether the values are right. The Entra ID
   * credentials stored in April 2026 were wrong, the admin screen showed a green
   * tick for four months, and the first person to find out was a customer whose
   * connect attempt died with an opaque 401 — eleven times.
   *
   * The probe is a `client_credentials` token request. Most providers do not
   * support that grant for this kind of app, and that is fine: RFC 6749 §5.2
   * reserves `invalid_client` for "client authentication failed", so any OTHER
   * error means the provider accepted the credentials and refused the grant.
   * Verified against Microsoft on 2026-09-11 — a wrong secret answers
   * `invalid_client` / AADSTS7000215, a right one gets as far as `invalid_grant`.
   */
  async testPlatformCredentials(providerSlug: string): Promise<{
    tested: boolean;
    valid: boolean;
    /** Short reason, safe to show in the admin UI. Never contains the secret. */
    message: string;
    /** Provider error code, e.g. `invalid_client` or AADSTS7000215. */
    providerError?: string;
  }> {
    const manifest = getManifest(providerSlug);
    if (!manifest || manifest.auth.type !== 'oauth2') {
      return {
        tested: false,
        valid: false,
        message: 'This provider does not use OAuth, so there is nothing to test.',
      };
    }

    const credentials = await this.getPlatformCredentials(
      providerSlug,
      manifest.auth.config,
    );
    if (!credentials) {
      return {
        tested: false,
        valid: false,
        message:
          'No platform credentials are stored, or they could not be decrypted.',
      };
    }

    const config = manifest.auth.config;
    const body = new URLSearchParams({ grant_type: 'client_credentials' });
    const headers: Record<string, string> = {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    };

    if (config.clientAuthMethod === 'header') {
      const basic = Buffer.from(
        `${credentials.clientId}:${credentials.clientSecret}`,
      ).toString('base64');
      headers['Authorization'] = `Basic ${basic}`;
    } else {
      body.set('client_id', credentials.clientId);
      body.set('client_secret', credentials.clientSecret);
    }

    // `.default` asks for whatever the app is already entitled to, so the probe
    // never widens access. Providers that do not know the parameter ignore it.
    body.set('scope', `${new URL(manifest.baseUrl ?? 'https://example.invalid').origin}/.default`);

    let response: Response;
    try {
      response = await fetch(config.tokenUrl, {
        method: 'POST',
        headers,
        body: body.toString(),
      });
    } catch (error) {
      return {
        tested: false,
        valid: false,
        message: `Could not reach ${config.tokenUrl}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }

    const raw = await response.text();
    let parsed: { error?: string; error_description?: string; access_token?: string } = {};
    try {
      parsed = JSON.parse(raw) as typeof parsed;
    } catch {
      // Non-JSON body: fall through on the status code alone.
    }

    if (response.ok && parsed.access_token) {
      return {
        tested: true,
        valid: true,
        message: 'The provider issued a token. Client ID and secret are correct.',
      };
    }

    const providerError = extractProviderErrorCode(parsed.error_description) ?? parsed.error;

    // The one answer that means the credentials themselves are wrong.
    if (parsed.error === 'invalid_client' || response.status === 401) {
      return {
        tested: true,
        valid: false,
        message:
          'The provider rejected the client ID or the client secret. A common cause is pasting the secret ID instead of the secret value.',
        providerError,
      };
    }

    return {
      tested: true,
      valid: true,
      message: `The provider accepted the credentials and refused this grant type, which is expected. Reported: ${providerError ?? response.status}.`,
      providerError,
    };
  }

  /**
   * Save custom OAuth app credentials for an organization
   */
  async saveOrgCredentials(
    providerSlug: string,
    organizationId: string,
    clientId: string,
    clientSecret: string,
    customScopes?: string[],
    customSettings?: Prisma.InputJsonValue,
  ): Promise<void> {
    const encryptedClientId =
      await this.credentialVaultService.encrypt(clientId);
    const encryptedClientSecret =
      await this.credentialVaultService.encrypt(clientSecret);

    await this.oauthAppRepository.upsert({
      providerSlug,
      organizationId,
      encryptedClientId,
      encryptedClientSecret,
      customScopes,
      customSettings: customSettings,
    });

    this.logger.log(
      `Saved custom OAuth credentials for ${providerSlug}, org: ${organizationId}`,
    );
  }

  /**
   * Delete custom OAuth app credentials for an organization
   */
  async deleteOrgCredentials(
    providerSlug: string,
    organizationId: string,
  ): Promise<void> {
    await this.oauthAppRepository.delete(providerSlug, organizationId);
    this.logger.log(
      `Deleted custom OAuth credentials for ${providerSlug}, org: ${organizationId}`,
    );
  }

  /**
   * Save platform-wide OAuth credentials (admin only)
   */
  async savePlatformCredentials(
    providerSlug: string,
    clientId: string,
    clientSecret: string,
    customScopes?: string[],
    customSettings?: Record<string, unknown>,
    userId?: string,
  ): Promise<void> {
    const encryptedClientId =
      await this.credentialVaultService.encrypt(clientId);
    const encryptedClientSecret =
      await this.credentialVaultService.encrypt(clientSecret);

    await this.platformCredentialRepository.upsert({
      providerSlug,
      encryptedClientId,
      encryptedClientSecret,
      customScopes,
      customSettings: customSettings as Prisma.InputJsonValue | undefined,
      createdById: userId,
    });

    this.logger.log(`Saved platform OAuth credentials for ${providerSlug}`);
  }

  /**
   * Delete platform-wide OAuth credentials (admin only)
   */
  async deletePlatformCredentials(providerSlug: string): Promise<void> {
    await this.platformCredentialRepository.delete(providerSlug);
    this.logger.log(`Deleted platform OAuth credentials for ${providerSlug}`);
  }

  /**
   * Get all platform credentials (for admin UI)
   */
  async getAllPlatformCredentials() {
    return this.platformCredentialRepository.findAll();
  }

  /**
   * Get org-level OAuth credentials
   */
  private async getOrgCredentials(
    providerSlug: string,
    organizationId: string,
    oauthConfig: OAuthConfig,
  ): Promise<OAuthCredentials | null> {
    const orgApp = await this.oauthAppRepository.findActiveByProviderAndOrg(
      providerSlug,
      organizationId,
    );

    if (!orgApp) {
      return null;
    }

    try {
      const clientId = await this.credentialVaultService.decrypt(
        orgApp.encryptedClientId as unknown as EncryptedData,
      );
      const clientSecret = await this.credentialVaultService.decrypt(
        orgApp.encryptedClientSecret as unknown as EncryptedData,
      );

      // Use custom scopes if provided, otherwise fall back to manifest defaults
      const scopes =
        orgApp.customScopes.length > 0
          ? orgApp.customScopes
          : oauthConfig.scopes;

      return {
        clientId,
        clientSecret,
        scopes,
        source: 'organization',
        customSettings:
          (orgApp.customSettings as Record<string, unknown>) || undefined,
      };
    } catch (error) {
      this.logger.error(`Failed to decrypt org OAuth credentials: ${error}`);
      return null;
    }
  }

  /**
   * Get platform-level OAuth credentials from database
   */
  private async getPlatformCredentials(
    providerSlug: string,
    oauthConfig: OAuthConfig,
  ): Promise<OAuthCredentials | null> {
    const platformCred =
      await this.platformCredentialRepository.findActiveByProviderSlug(
        providerSlug,
      );

    if (!platformCred) {
      return null;
    }

    try {
      const clientId = await this.credentialVaultService.decrypt(
        platformCred.encryptedClientId as unknown as EncryptedData,
      );
      const clientSecret = await this.credentialVaultService.decrypt(
        platformCred.encryptedClientSecret as unknown as EncryptedData,
      );

      // Use custom scopes if provided, otherwise fall back to manifest defaults
      const scopes =
        platformCred.customScopes.length > 0
          ? platformCred.customScopes
          : oauthConfig.scopes;

      return {
        clientId,
        clientSecret,
        scopes,
        source: 'platform',
        customSettings: (
          platformCred as { customSettings?: Record<string, unknown> }
        ).customSettings,
      };
    } catch (error) {
      this.logger.error(
        `Failed to decrypt platform OAuth credentials: ${error}`,
      );
      return null;
    }
  }
}
