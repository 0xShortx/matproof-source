import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Body,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import type { Response } from 'express';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { Public } from '../auth/public.decorator';
import { RequirePermission } from '../auth/require-permission.decorator';
import {
  CreatePenetrationTestDto,
  RunScenarioDto,
  VerifyFindingFixDto,
} from './dto/create-penetration-test.dto';
import { SecurityPenetrationTestsService } from './security-penetration-tests.service';

/** Grey-box login credentials accepted on schedules (write-only). Mirrors the
 *  single-scan AuthConfigDto; schedules have no active mode (read-only only). */
type GreyboxAuthBody = {
  type: 'form' | 'basic' | 'api-login';
  loginUrl?: string;
  usernameField?: string;
  passwordField?: string;
  username: string;
  password: string;
  totpSecret?: string;
  originHeader?: string;
  cfAccessClientId?: string;
  cfAccessClientSecret?: string;
  successCheck?: { urlIncludes?: string; selector?: string; cookieName?: string };
  secondaryAccount?: { username: string; password: string; totpSecret?: string };
};

@ApiTags('Security Penetration Tests')
@Controller({ path: 'security-penetration-tests', version: '1' })
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
@UseGuards(HybridAuthGuard, PermissionGuard)
export class SecurityPenetrationTestsController {
  constructor(
    private readonly service: SecurityPenetrationTestsService,
  ) {}

  @Get()
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'List penetration test runs',
    description:
      'Returns all penetration tests created for the organization.',
  })
  @ApiResponse({
    status: 200,
    description: 'Penetration tests returned',
  })
  async list(@OrganizationId() organizationId: string) {
    return this.service.listReports(organizationId);
  }

  @Post()
  @RequirePermission('pentest', 'create')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Create penetration test',
    description:
      'Creates a new penetration test run and returns the run metadata.',
  })
  @ApiResponse({
    status: 201,
    description: 'Penetration test created',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request payload',
  })
  async create(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body() body: CreatePenetrationTestDto,
  ) {
    return this.service.createReport(organizationId, body, authContext.userEmail);
  }

  @Post('scenarios/:templateId/run')
  @RequirePermission('pentest', 'create')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Run an ATT&CK scenario',
    description:
      'Launches a threat-led ATT&CK scenario kill-chain (DORA Art. 25) from a ' +
      'catalog template against the supplied target.',
  })
  @ApiResponse({ status: 201, description: 'Scenario run created' })
  @ApiResponse({ status: 404, description: 'Scenario template not found' })
  async runScenario(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Param('templateId') templateId: string,
    @Body() body: RunScenarioDto,
  ) {
    return this.service.createScenarioRun(
      organizationId,
      templateId,
      body,
      authContext.userEmail,
    );
  }

  @Get('github/repos')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'List accessible GitHub repositories',
    description:
      'Returns GitHub repositories accessible with the connected GitHub integration.',
  })
  @ApiResponse({
    status: 200,
    description: 'Repository list returned',
  })
  async listGithubRepos(@OrganizationId() organizationId: string) {
    return this.service.listGithubRepos(organizationId);
  }

  @Post('github/personal-access-token')
  @RequirePermission('pentest', 'create')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Connect GitHub via a Personal Access Token',
    description:
      'Bypasses our OAuth App for users whose GitHub org restricts third-party OAuth apps. Token is validated against GitHub /user and stored in the encrypted credential vault.',
  })
  async connectGithubViaPat(
    @OrganizationId() organizationId: string,
    @Body() body: { token: string },
  ) {
    if (!body?.token || typeof body.token !== 'string') {
      return { ok: false, error: 'Missing token in request body.' };
    }
    return this.service.connectGithubViaPat(organizationId, body.token);
  }

  @Get('github/app/install-url')
  @RequirePermission('pentest', 'create')
  @ApiOperation({
    summary: 'Get GitHub App install URL',
    description:
      'Returns the github.com/apps/<slug>/installations/new URL with state=orgId. Frontend redirects the user there; GitHub handles repo selection + redirect back to /github/app/callback.',
  })
  getGithubAppInstallUrl(@OrganizationId() organizationId: string) {
    return this.service.getGithubAppInstallUrl(organizationId);
  }

  @Public()
  @Get('github/app/callback')
  @ApiOperation({
    summary: 'GitHub App install callback (public, called by GitHub)',
    description:
      'GitHub redirects here after a customer installs the app. We resolve the org from the state param, persist installation_id, then 302 the user back to the app so they see a normal page (not raw JSON).',
  })
  async handleGithubAppCallback(
    @Query() query: { installation_id?: string; setup_action?: string; state?: string; code?: string },
    @Res() res: Response,
  ) {
    const appUrl = process.env.APP_URL ?? 'https://app.matproof.com';
    const installationId = Number(query.installation_id);
    if (!Number.isFinite(installationId) || installationId <= 0) {
      return res.redirect(`${appUrl}/security/penetration-tests?github_app=error&reason=invalid_installation_id`);
    }
    const result = await this.service.handleGithubAppCallback({
      installationId,
      setupAction: query.setup_action ?? 'install',
      state: query.state ?? '',
    });
    if (!result.ok) {
      return res.redirect(
        `${appUrl}/security/penetration-tests?github_app=error&reason=${encodeURIComponent(result.error.slice(0, 100))}`,
      );
    }
    return res.redirect(
      `${appUrl}/${result.orgId}/security/penetration-tests?github_app=installed`,
    );
  }

  // IMPORTANT: literal-path routes (targets, schedules) MUST be declared
  // before @Get(':id') / @Delete(':id') etc. Nest matches routes in
  // registration order, so a greedy `:id` param catches everything below
  // and makes `/targets` return 404 (scan 'targets' doesn't exist).

  // ─── Target ownership verification ──

  @Get('targets')
  @RequirePermission('pentest', 'read')
  @ApiOperation({ summary: 'List verified target domains for the organization' })
  async listTargets(@OrganizationId() organizationId: string) {
    return this.service.listTargets(organizationId);
  }

  @Post('targets')
  @RequirePermission('pentest', 'create')
  @ApiOperation({
    summary: 'Start verification for a new target domain',
    description: 'Returns DNS TXT and HTTP file instructions the customer must add to prove ownership.',
  })
  async createTarget(
    @OrganizationId() organizationId: string,
    @Body() body: { domain: string },
  ) {
    return this.service.createTarget(organizationId, body.domain);
  }

  @Post('targets/:domain/verify')
  @RequirePermission('pentest', 'create')
  @ApiOperation({ summary: 'Probe DNS / HTTP and mark domain verified if token found' })
  async verifyTarget(
    @OrganizationId() organizationId: string,
    @Param('domain') domain: string,
  ) {
    return this.service.verifyTarget(organizationId, domain);
  }

  // ─── Continuous testing (scan schedules) ──

  @Get('schedules')
  @RequirePermission('pentest', 'read')
  @ApiOperation({ summary: 'List scan schedules for the organization' })
  async listSchedules(@OrganizationId() organizationId: string) {
    const schedules = await this.service.listSchedules(organizationId);
    return { schedules };
  }

  @Post('schedules')
  @RequirePermission('pentest', 'create')
  @ApiOperation({
    summary: 'Create a recurring scan schedule',
    description:
      'Creates a scan_schedule that fires scans on the given cadence (hourly | daily | weekly | monthly).',
  })
  async createSchedule(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Body()
    body: {
      name: string;
      targetUrl: string;
      repoUrl?: string;
      configYaml?: string;
      testMode?: boolean;
      authHeaders?: Record<string, string>;
      webhookUrl?: string;
      notificationEmail?: string;
      cadence: 'hourly' | 'daily' | 'weekly' | 'monthly';
      enabled?: boolean;
      // Grey-box (recurring): schedules are read-only only. Write-only creds.
      authenticatedTestingConsent?: boolean;
      auth?: GreyboxAuthBody;
    },
  ) {
    return this.service.createSchedule(organizationId, body, authContext.userEmail);
  }

  @Get('schedules/:id')
  @RequirePermission('pentest', 'read')
  @ApiOperation({ summary: 'Fetch a single scan schedule' })
  async getSchedule(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.service.getSchedule(organizationId, id);
  }

  @Patch('schedules/:id')
  @RequirePermission('pentest', 'update')
  @ApiOperation({ summary: 'Update a scan schedule (name / cadence / enabled / notifications)' })
  async updateSchedule(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      testMode?: boolean;
      cadence?: 'hourly' | 'daily' | 'weekly' | 'monthly';
      enabled?: boolean;
      notificationEmail?: string | null;
      webhookUrl?: string | null;
      // Re-confirm consent / pause; replace creds, or null to clear.
      authenticatedTestingConsent?: boolean;
      auth?: GreyboxAuthBody | null;
    },
  ) {
    return this.service.updateSchedule(organizationId, id, body);
  }

  @Delete('schedules/:id')
  @RequirePermission('pentest', 'delete')
  @ApiOperation({ summary: 'Delete a scan schedule' })
  async deleteSchedule(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.service.deleteSchedule(organizationId, id);
  }

  // ─── Remediation verification ("Verify fix" retests) ──

  @Post('findings/:findingId/verify-fix')
  @RequirePermission('pentest', 'create')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Verify a fix from a compliance finding',
    description:
      'Resolves a compliance Finding (raised by the pentest → compliance loop) back to ' +
      'its engine run + finding, then launches a focused verification retest. On pass, ' +
      'the Finding closes and its Corrective Action is marked verified with evidence.',
  })
  @ApiResponse({ status: 201, description: 'Verification retest created' })
  @ApiResponse({ status: 404, description: 'Finding not linked to a penetration test' })
  @ApiResponse({ status: 409, description: 'A verification retest is already running' })
  async verifyFixByComplianceFinding(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Param('findingId') findingId: string,
    @Body() body: VerifyFindingFixDto,
  ) {
    return this.service.verifyFindingFixByComplianceFinding(
      organizationId,
      findingId,
      { auth: body.auth },
      authContext.userEmail,
    );
  }

  @Get(':id')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'Get penetration test status',
    description: 'Returns a penetration test run with progress metadata.',
  })
  @ApiResponse({
    status: 200,
    description: 'Penetration test returned',
  })
  @ApiResponse({
    status: 404,
    description: 'Penetration test not found',
  })
  async getById(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.service.getReport(organizationId, id);
  }

  @Delete(':id')
  @RequirePermission('pentest', 'delete')
  @ApiOperation({
    summary: 'Delete a penetration test run',
    description:
      'Permanently removes the scan + its findings + report. Running scans cannot be deleted (409).',
  })
  @ApiResponse({ status: 200, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiResponse({ status: 409, description: 'Scan is still in-flight' })
  async deleteById(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.service.deletePentest(organizationId, id);
  }

  @Get(':id/findings')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'List findings for a scan',
    description: 'Returns all findings for the scan with agent + severity + validation status.',
  })
  async getFindings(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    const findings = await this.service.listReportFindings(organizationId, id);
    return { findings };
  }

  @Get(':id/scenario-results')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'ATT&CK kill-chain results for a scenario run',
    description:
      'Returns the scenario definition + per-technique outcomes (live during ' +
      'the run, durable after). Empty results for a non-scenario or provisioning run.',
  })
  async getScenarioResults(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.service.getScenarioResults(organizationId, id);
  }

  @Post(':id/findings/:externalId/verify')
  @RequirePermission('pentest', 'create')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Verify a fix (focused retest of one finding)',
    description:
      'Launches a focused engine retest of a single finding from a completed run. ' +
      'The engine runs only the originating agent and auto-marks the finding ' +
      'REMEDIATED when it no longer reproduces; the completion webhook then closes ' +
      'the linked compliance Finding and marks its Corrective Action verified. ' +
      'Grey-box findings require credentials to be re-supplied (the parent scan ' +
      'credentials were deleted on completion). Retests are always read-only.',
  })
  @ApiResponse({ status: 201, description: 'Verification retest created' })
  @ApiResponse({ status: 404, description: 'Run or finding not found' })
  @ApiResponse({ status: 409, description: 'Already remediated, or a retest is already running' })
  async verifyFindingFix(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
    @Param('id') id: string,
    @Param('externalId') externalId: string,
    @Body() body: VerifyFindingFixDto,
  ) {
    return this.service.verifyFindingFix(
      organizationId,
      id,
      externalId,
      { auth: body.auth },
      authContext.userEmail,
    );
  }

  @Get(':id/progress')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'Get penetration test progress',
    description: 'Returns detailed progress for an in-flight report run.',
  })
  @ApiResponse({
    status: 200,
    description: 'Progress returned',
  })
  async getProgress(@OrganizationId() organizationId: string, @Param('id') id: string) {
    return this.service.getReportProgress(organizationId, id);
  }

  @Get(':id/report')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'Get penetration test output',
    description: 'Returns the markdown report output for a completed run.',
  })
  @ApiResponse({
    status: 200,
    description: 'Markdown report output',
  })
  async getReport(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const output = await this.service.getReportOutput(organizationId, id);

    response.set({
      'Content-Type': output.contentType,
      'Cache-Control': 'no-store',
    });

    return new StreamableFile(output.buffer);
  }

  @Get(':id/pdf')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'Get penetration test PDF',
    description: 'Returns the PDF version of a completed report.',
  })
  @ApiResponse({
    status: 200,
    description: 'PDF report artifact',
  })
  async getPdf(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const output = await this.service.getReportPdf(organizationId, id);

    response.set({
      'Content-Type': output.contentType,
      'Content-Disposition':
        output.contentDisposition ??
        `attachment; filename="penetration-test-${id}.pdf"`,
      'Cache-Control': 'no-store',
    });

    return new StreamableFile(output.buffer);
  }

  @Get(':id/sarif')
  @RequirePermission('pentest', 'read')
  @ApiOperation({
    summary: 'Get penetration test SARIF 2.1.0 export',
    description:
      'Returns SARIF JSON for ingestion into GitHub Advanced Security / GitLab / Azure DevOps security dashboards.',
  })
  @ApiResponse({ status: 200, description: 'SARIF 2.1.0 report' })
  async getSarif(
    @OrganizationId() organizationId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const output = await this.service.getReportSarif(organizationId, id);

    response.set({
      'Content-Type': output.contentType,
      'Content-Disposition':
        output.contentDisposition ??
        `attachment; filename="penetration-test-${id}.sarif"`,
      'Cache-Control': 'no-store',
    });

    return new StreamableFile(output.buffer);
  }

  @Post('webhook')
  @Public()
  @ApiOperation({
    summary: 'Receive penetration test webhook events',
    description:
      'Receives callback payloads from the penetration test provider when a run is updated. Per-run webhook token validation is enforced when handshake state exists.',
  })
  @ApiHeader({
    name: 'X-Webhook-Id',
    description:
      'Optional provider event identifier used for idempotency detection.',
    required: false,
  })
  @ApiHeader({
    name: 'X-Webhook-Token',
    description:
      'Optional webhook token header. Query param webhookToken is also accepted.',
    required: false,
  })
  @ApiQuery({
    name: 'webhookToken',
    required: false,
    description:
      'Per-job webhook token used for handshake validation when callbacks are sent to Matproof.',
  })
  @ApiResponse({
    status: 200,
    description: 'Webhook handled',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid webhook payload',
  })
  @HttpCode(200)
  async handleWebhook(
    @Req() request: Request,
    @Body() body: Record<string, unknown>,
  ) {
    const webhookToken =
      this.extractStringFromQuery(request, 'webhookToken') ??
      this.extractStringFromHeader(request, 'x-webhook-token');
    const eventId =
      this.extractStringFromHeader(request, 'x-webhook-id') ??
      this.extractStringFromHeader(request, 'x-request-id');

    return this.service.handleWebhook(body, {
      webhookToken,
      eventId,
    });
  }

  private extractStringFromQuery(request: Request, key: string): string | undefined {
    const queryValue = request.query[key];
    if (Array.isArray(queryValue)) {
      return this.extractStringFromQueryValue(queryValue[0]);
    }

    return this.extractStringFromQueryValue(queryValue);
  }

  private extractStringFromQueryValue(value: unknown): string | undefined {
    return typeof value === 'string' ? value : undefined;
  }

  private extractStringFromHeader(
    request: Request,
    key: string,
  ): string | undefined {
    const headerValue = request.headers[key.toLowerCase()];

    if (Array.isArray(headerValue)) {
      return typeof headerValue[0] === 'string' ? headerValue[0] : undefined;
    }

    return typeof headerValue === 'string' ? headerValue : undefined;
  }
}
