import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  HttpException,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { PlanLimitGuard, PlanLimit } from '../../auth/plan-limit.guard';
import type { Response } from 'express';
import { randomBytes, createHash } from 'crypto';
import { OAuthStateRepository } from '../repositories/oauth-state.repository';
import { ProviderRepository } from '../repositories/provider.repository';
import { ConnectionRepository } from '../repositories/connection.repository';
import { CredentialVaultService } from '../services/credential-vault.service';
import { ConnectionService } from '../services/connection.service';
import { OAuthCredentialsService } from '../services/oauth-credentials.service';
import { AutoCheckRunnerService } from '../services/auto-check-runner.service';
import { getManifest, type OAuthConfig } from '@matproof/integration-platform';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { PermissionGuard } from '../../auth/permission.guard';
import { RequirePermission } from '../../auth/require-permission.decorator';
import { Public } from '../../auth/public.decorator';
import { OrganizationId } from '../../auth/auth-context.decorator';
import { ApiOperation } from '@nestjs/swagger';

interface StartOAuthDto {
  providerSlug: string;
  /**
   * organizationId is deliberately absent: the tenant comes from the
   * authenticated context via @OrganizationId(). Accepting it here would let
   * any authenticated caller name the org it wants to act on.
   */
  userId: string;
  redirectUrl?: string;
}

interface OAuthCallbackQuery {
  code: string;
  state: string;
  error?: string;
  error_description?: string;
}

/**
 * Pull the useful part out of a token-endpoint error body. OAuth 2.0 specifies
 * `{ error, error_description }`; Microsoft hides a code such as AADSTS7000215
 * inside the description. Capped and whitespace-collapsed, because the body can
 * be an HTML page.
 */
function describeTokenError(body: string): string {
  if (!body) return '';

  let detail = body;
  try {
    const parsed = JSON.parse(body) as {
      error?: string;
      error_description?: string;
    };
    const parts = [parsed.error, parsed.error_description].filter(Boolean);
    if (parts.length) detail = parts.join(': ');
  } catch {
    // Not JSON — fall through with the raw text.
  }

  const trimmed = detail.replace(/\s+/g, ' ').trim().slice(0, 300);
  return trimmed ? ` - ${trimmed}` : '';
}

@Controller({ path: 'integrations/oauth', version: '1' })
export class OAuthController {
  private readonly logger = new Logger(OAuthController.name);

  constructor(
    private readonly oauthStateRepository: OAuthStateRepository,
    private readonly providerRepository: ProviderRepository,
    private readonly connectionRepository: ConnectionRepository,
    private readonly credentialVaultService: CredentialVaultService,
    private readonly connectionService: ConnectionService,
    private readonly oauthCredentialsService: OAuthCredentialsService,
    private readonly autoCheckRunnerService: AutoCheckRunnerService,
  ) {}

  /**
   * Check if OAuth credentials are available for a provider
   */
  @Get('availability')
  @ApiOperation({
    summary: 'Check whether OAuth is available',
    description:
      "Whether a provider can be connected by OAuth for this organisation, which needs either a Matproof platform app or the organisation's own OAuth app.",
  })
  @UseGuards(HybridAuthGuard, PermissionGuard)
  @RequirePermission('integration', 'read')
  async checkAvailability(
    @Query('providerSlug') providerSlug: string,
    @OrganizationId() organizationId: string,
  ) {
    if (!providerSlug || !organizationId) {
      throw new HttpException(
        'providerSlug and organizationId are required',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.oauthCredentialsService.checkAvailability(
      providerSlug,
      organizationId,
    );
  }

  /**
   * Start OAuth flow - returns authorization URL
   */
  @Post('start')
  @ApiOperation({
    summary: 'Start an OAuth flow',
    description:
      'Returns the provider authorization URL to send the user to. State is generated server side and checked on the way back.',
  })
  @RequirePermission('integration', 'create')
  @UseGuards(HybridAuthGuard, PermissionGuard, PlanLimitGuard)
  @PlanLimit('integration')
  async startOAuth(
    @OrganizationId() organizationId: string,
    @Body() body: StartOAuthDto,
  ): Promise<{ authorizationUrl: string }> {
    const { providerSlug, userId, redirectUrl } = body;

    // Get manifest and OAuth config
    const manifest = getManifest(providerSlug);
    if (!manifest) {
      throw new HttpException(
        `Provider ${providerSlug} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (manifest.auth.type !== 'oauth2') {
      throw new HttpException(
        `Provider ${providerSlug} does not use OAuth`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const oauthConfig = manifest.auth.config;

    // Get OAuth credentials (org-level or platform-level)
    const credentials = await this.oauthCredentialsService.getCredentials(
      providerSlug,
      organizationId,
    );

    if (!credentials) {
      const availability = await this.oauthCredentialsService.checkAvailability(
        providerSlug,
        organizationId,
      );
      throw new HttpException(
        {
          message: `No OAuth credentials available for ${providerSlug}`,
          setupInstructions: availability.setupInstructions,
          createAppUrl: availability.createAppUrl,
        },
        HttpStatus.PRECONDITION_FAILED,
      );
    }

    // Ensure provider exists in DB
    await this.providerRepository.upsert({
      slug: manifest.id,
      name: manifest.name,
      category: manifest.category,
      capabilities: manifest.capabilities,
      isActive: manifest.isActive,
    });

    // Generate PKCE code verifier if needed
    let codeVerifier: string | undefined;
    let codeChallenge: string | undefined;

    if (oauthConfig.pkce) {
      codeVerifier = randomBytes(32).toString('base64url');
      codeChallenge = createHash('sha256')
        .update(codeVerifier)
        .digest('base64url');
    }

    // Create OAuth state record
    const oauthState = await this.oauthStateRepository.create({
      providerSlug,
      organizationId,
      userId,
      codeVerifier,
      redirectUrl,
    });

    // Build authorization URL, replacing any placeholders with additional OAuth settings
    let authorizeUrl = oauthConfig.authorizeUrl;
    if (credentials.customSettings && oauthConfig.additionalOAuthSettings) {
      // Dynamically replace tokens based on additionalOAuthSettings definition
      for (const setting of oauthConfig.additionalOAuthSettings) {
        if (setting.token && credentials.customSettings[setting.id]) {
          authorizeUrl = authorizeUrl.replace(
            setting.token,
            String(credentials.customSettings[setting.id]),
          );
        }
      }
    }
    const authUrl = new URL(authorizeUrl);

    // Standard OAuth2 params
    authUrl.searchParams.set('client_id', credentials.clientId);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('state', oauthState.state);

    // Callback URL
    const callbackUrl = `${process.env.BASE_URL || 'http://localhost:3333'}/v1/integrations/oauth/callback`;
    authUrl.searchParams.set('redirect_uri', callbackUrl);

    // Scopes
    if (credentials.scopes.length > 0) {
      authUrl.searchParams.set('scope', credentials.scopes.join(' '));
    }

    // PKCE
    if (codeChallenge) {
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
    }

    // Additional authorization params from manifest
    if (oauthConfig.authorizationParams) {
      for (const [key, value] of Object.entries(
        oauthConfig.authorizationParams,
      )) {
        authUrl.searchParams.set(key, String(value));
      }
    }

    this.logger.log(
      `Starting OAuth flow for ${providerSlug}, org: ${organizationId} (credentials from ${credentials.source})`,
    );

    return { authorizationUrl: authUrl.toString() };
  }

  /**
   * OAuth callback - exchanges code for tokens
   */
  /**
   * Deliberately unauthenticated: this is the provider's browser redirect, so
   * it carries no session, cookie or API key of ours. The `state` parameter is
   * the credential — it is looked up in IntegrationOAuthState below and the
   * organization is taken from that row, never from the query string.
   */
  @Public()
  @Get('callback')
  @ApiOperation({
    summary: 'OAuth redirect target',
    description:
      'Where the provider sends the user after they approve. Exchanges the code for tokens, stores them encrypted, and creates the connection. Called by the browser, not by an API client.',
  })
  async oauthCallback(
    @Query() query: OAuthCallbackQuery,
    @Res() res: Response,
  ): Promise<void> {
    const { code, state, error, error_description } = query;

    // Handle OAuth errors. The provider still echoes `state` on an error
    // redirect, so read it first: without the org id the redirect went to
    // `${APP_URL}/integrations`, a route that does not exist. Cyberfy hit that
    // 404 when Entra ID answered "admin approval pending" (access_denied).
    if (error) {
      this.logger.error(`OAuth error: ${error} - ${error_description}`);
      const errorState = state
        ? await this.oauthStateRepository.findByState(state)
        : null;
      if (errorState) {
        await this.oauthStateRepository.delete(state).catch(() => undefined);
      }
      const errorUrl = this.buildRedirectUrl(
        errorState?.redirectUrl,
        {
          error,
          error_description:
            this.describeAuthorizeError(
              errorState?.providerSlug,
              error,
              error_description,
            ) ||
            'OAuth authorization failed',
          ...(errorState ? { provider: errorState.providerSlug } : {}),
        },
        errorState?.organizationId,
      );
      res.redirect(errorUrl);
      return;
    }

    if (!code || !state) {
      const errorUrl = this.buildRedirectUrl(null, {
        error: 'invalid_request',
        error_description: 'Missing code or state parameter',
      });
      res.redirect(errorUrl);
      return;
    }

    // Validate state
    const oauthState = await this.oauthStateRepository.findByState(state);
    if (!oauthState) {
      const errorUrl = this.buildRedirectUrl(null, {
        error: 'invalid_state',
        error_description: 'Invalid or expired OAuth state',
      });
      res.redirect(errorUrl);
      return;
    }

    if (oauthState.expiresAt < new Date()) {
      await this.oauthStateRepository.delete(state);
      const errorUrl = this.buildRedirectUrl(
        oauthState.redirectUrl,
        {
          error: 'expired_state',
          error_description: 'OAuth state has expired',
          // Without this the frontend records the failure against provider
          // "unknown" (PlatformIntegrations reads `?provider`), so the one table
          // built to diagnose a failed connect could not say which integration
          // it was. Every Cyberfy failure in integration_oauth_errors is filed
          // under "unknown" for exactly this reason.
          provider: oauthState.providerSlug,
        },
        oauthState.organizationId,
      );
      res.redirect(errorUrl);
      return;
    }

    try {
      // Get manifest and OAuth config
      const manifest = getManifest(oauthState.providerSlug);
      if (!manifest || manifest.auth.type !== 'oauth2') {
        throw new Error(`Invalid provider: ${oauthState.providerSlug}`);
      }

      const oauthConfig = manifest.auth.config;

      // Get OAuth credentials
      const credentials = await this.oauthCredentialsService.getCredentials(
        oauthState.providerSlug,
        oauthState.organizationId,
      );

      if (!credentials) {
        throw new Error('OAuth credentials no longer available');
      }

      // Exchange code for tokens
      const tokens = await this.exchangeCodeForTokens(
        oauthConfig,
        credentials,
        code,
        oauthState.codeVerifier,
      );

      // Get or create provider
      const provider = await this.providerRepository.findBySlug(
        oauthState.providerSlug,
      );
      if (!provider) {
        throw new Error(`Provider not found: ${oauthState.providerSlug}`);
      }

      // Get or create connection
      let connection = await this.connectionRepository.findByProviderAndOrg(
        provider.id,
        oauthState.organizationId,
      );

      if (!connection) {
        connection = await this.connectionService.createConnection({
          providerSlug: oauthState.providerSlug,
          organizationId: oauthState.organizationId,
          authStrategy: 'oauth2',
        });
      }

      // Store tokens
      await this.credentialVaultService.storeOAuthTokens(connection.id, tokens);

      // Provider-specific post-OAuth actions
      if (oauthState.providerSlug === 'rippling') {
        // Rippling requires calling mark_app_installed to finalize
        // See: https://developer.rippling.com/documentation/developer-portal/v2-guides/installation
        await this.markRipplingAppInstalled(tokens.access_token);
      }

      // Clean up state
      await this.oauthStateRepository.delete(state);

      this.logger.log(
        `OAuth completed for ${oauthState.providerSlug}, org: ${oauthState.organizationId}`,
      );

      // Auto-run checks if possible (fire and forget - don't block the redirect)
      this.autoCheckRunnerService
        .tryAutoRunChecks(connection.id)
        .then((didRun) => {
          if (didRun) {
            this.logger.log(
              `Auto-ran checks for ${oauthState.providerSlug} after OAuth`,
            );
          }
        })
        .catch((err) => {
          this.logger.warn(
            `Failed to auto-run checks after OAuth: ${err.message}`,
          );
        });

      // Redirect to success URL
      const successUrl = this.buildRedirectUrl(
        oauthState.redirectUrl,
        {
          success: 'true',
          provider: oauthState.providerSlug,
        },
        oauthState.organizationId,
      );
      res.redirect(successUrl);
    } catch (err) {
      this.logger.error(`OAuth callback error: ${err}`);
      await this.oauthStateRepository.delete(state);

      const errorUrl = this.buildRedirectUrl(
        oauthState.redirectUrl,
        {
          error: 'token_exchange_failed',
          error_description:
            err instanceof Error
              ? err.message
              : 'Failed to exchange code for tokens',
          provider: oauthState.providerSlug,
        },
        oauthState.organizationId,
      );
      res.redirect(errorUrl);
    }
  }

  private async exchangeCodeForTokens(
    config: OAuthConfig,
    credentials: { clientId: string; clientSecret: string },
    code: string,
    codeVerifier?: string | null,
  ): Promise<{
    access_token: string;
    refresh_token?: string;
    token_type?: string;
    expires_in?: number;
    scope?: string;
  }> {
    const callbackUrl = `${process.env.BASE_URL || 'http://localhost:3333'}/v1/integrations/oauth/callback`;

    // Build token request body
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: callbackUrl,
    });

    // Add PKCE verifier if present
    if (codeVerifier) {
      body.set('code_verifier', codeVerifier);
    }

    // Add additional token params from manifest
    if (config.tokenParams) {
      for (const [key, value] of Object.entries(config.tokenParams)) {
        body.set(key, String(value));
      }
    }

    // Prepare headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    };

    // Add client credentials based on auth method
    // Per OAuth 2.0 RFC 6749 Section 2.3.1, when using HTTP Basic auth (header),
    // client credentials should NOT be included in the request body
    if (config.clientAuthMethod === 'header') {
      const creds = Buffer.from(
        `${credentials.clientId}:${credentials.clientSecret}`,
      ).toString('base64');
      headers['Authorization'] = `Basic ${creds}`;
    } else {
      // Default: send in body
      body.set('client_id', credentials.clientId);
      body.set('client_secret', credentials.clientSecret);
    }

    // Make token request
    const response = await fetch(config.tokenUrl, {
      method: 'POST',
      headers,
      body: body.toString(),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      this.logger.error(
        `Token exchange failed: ${response.status} - ${errorBody}`,
      );

      // The provider's own words, not just the status code.
      //
      // This threw a bare `Token exchange failed: 401` and kept the body in a
      // server log nobody reads. Cyberfy hit it eleven times over three weeks;
      // every one of those failures was Microsoft answering
      // `AADSTS7000215: Invalid client secret provided`, and neither they nor we
      // could see it. The message travels to the redirect and into
      // integration_oauth_errors, so the next one is diagnosable on sight.
      throw new Error(
        `Token exchange failed: ${response.status}${describeTokenError(errorBody)}`,
      );
    }

    const tokens = await response.json();

    if (!tokens.access_token) {
      throw new Error('No access token in response');
    }

    return tokens;
  }

  /**
   * Mark Rippling app as installed (required by Rippling)
   * See: https://developer.rippling.com/documentation/developer-portal/v2-guides/installation
   */
  private async markRipplingAppInstalled(accessToken: string): Promise<void> {
    try {
      const response = await fetch(
        'https://api.rippling.com/platform/api/mark_app_installed',
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.warn(
          `Failed to mark Rippling app as installed: ${response.status} - ${errorText}`,
        );
        // Don't throw - the OAuth flow itself succeeded
      } else {
        await response.json(); // consume body
        this.logger.log('Rippling app marked as installed');
      }
    } catch (error) {
      this.logger.warn(`Error marking Rippling app as installed: ${error}`);
      // Don't throw - the OAuth flow itself succeeded
    }
  }

  private static readonly ALLOWED_REDIRECT_HOSTS = new Set([
    'app.matproof.com',
    // Staging: without it the onboarding connect step returns to APP_URL root
    // instead of /onboarding/[orgId].
    'staging-app.matproof.com',
    'dev.matproof.com',
    'portal.matproof.com',
    'editor.matproof.com',
    'localhost:3000',
    'localhost:3002',
    'localhost:3004',
  ]);

  /**
   * Microsoft sends `access_denied` when a non-admin user requests an app
   * that needs admin consent and clicks "Back to app" on the "Approval
   * required / request pending" screen. Its own description is an AADSTS
   * string the user cannot act on, so say what to do instead.
   */
  private describeAuthorizeError(
    providerSlug: string | undefined,
    error: string,
    description: string | undefined,
  ): string | undefined {
    const isMicrosoft =
      providerSlug === 'entra-id' || providerSlug === 'microsoft-365';
    if (!isMicrosoft) return description;
    if (
      error === 'access_denied' ||
      error === 'consent_required' ||
      /AADSTS65001|AADSTS90094|admin/i.test(description ?? '')
    ) {
      return 'Microsoft needs admin approval for Matproof. Ask a Microsoft admin to approve the request under Entra ID > Enterprise applications > Admin consent requests, then click Connect again.';
    }
    return description;
  }

  private buildRedirectUrl(
    baseUrl: string | null | undefined,
    params: Record<string, string>,
    organizationId?: string,
  ): string {
    // Use provided URL or build default with org ID
    let targetUrl: string;
    if (baseUrl) {
      // Validate redirect URL against allowlist to prevent open redirect
      try {
        const parsed = new URL(baseUrl);
        if (!OAuthController.ALLOWED_REDIRECT_HOSTS.has(parsed.host)) {
          this.logger.warn(
            `Blocked redirect to untrusted host: ${parsed.host}`,
          );
          targetUrl = `${process.env.APP_URL || 'http://localhost:3000'}`;
        } else {
          targetUrl = baseUrl;
        }
      } catch {
        this.logger.warn(`Invalid redirect URL: ${baseUrl}`);
        targetUrl = `${process.env.APP_URL || 'http://localhost:3000'}`;
      }
    } else {
      targetUrl = `${process.env.APP_URL || 'http://localhost:3000'}`;
      // `/integrations` without an org id is not a route in the app (it
      // renders a 404). With no org, land on the app root, which picks the
      // user's org itself.
      if (organizationId) {
        targetUrl += `/${organizationId}/integrations`;
      }
    }

    const url = new URL(targetUrl);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    return url.toString();
  }
}
