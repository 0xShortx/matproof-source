import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { db, hasModule } from '@matproof/db';
import type { FindingSeverity, CorrectiveActionPriority } from '@matproof/db';
import { createHash, timingSafeEqual } from 'node:crypto';

import { CredentialVaultService } from '../integration-platform/services/credential-vault.service';
import type {
  AuthConfigDto,
  CreatePenetrationTestDto,
} from './dto/create-penetration-test.dto';
import {
  PentestEngineClient,
  type CreatePentestRun,
  type PentestFinding,
  type PentestProgress as EnginePentestProgress,
  type PentestRun,
} from './pentest-engine-client';
import {
  AGENT_TO_REQUIREMENTS,
  buildRequirementWhere,
  isSentinelAgent,
  type SentinelAgent,
} from './control-mapping';

export interface GithubRepo {
  id: number;
  name: string;
  fullName: string;
  private: boolean;
  htmlUrl: string;
}

export type PentestReportStatus =
  | 'provisioning'
  | 'cloning'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type PentestProgress = EnginePentestProgress;

export interface SecurityPenetrationTest {
  id: string;
  targetUrl: string;
  repoUrl?: string | null;
  status: PentestReportStatus;
  testMode?: boolean | null;
  createdAt: string;
  updatedAt: string;
  error?: string | null;
  failedReason?: string | null;
  temporalUiUrl?: string | null;
  webhookUrl?: string | null;
  notificationEmail?: string | null;
  progress?: PentestProgress;
}

export interface BinaryArtifact {
  buffer: Buffer;
  contentType: string;
  contentDisposition?: string | null;
}

interface PentestCompletedWebhookPayload {
  runId: string;
  report: {
    markdown: string;
    costUsd: number;
    durationMs: number;
    agentCount: number;
  };
}

interface PentestFailedWebhookPayload {
  runId: string;
  error: string;
  failedAt: string;
}

type WebhookEventType = 'status' | 'completed' | 'failed';

interface WebhookRequestMetadata {
  webhookToken?: string;
  eventId?: string;
}

interface PersistedWebhookHandshake {
  tokenHash: string;
  createdAt: string;
  lastEventId?: string;
  lastPayloadHash?: string;
  lastWebhookAt?: string;
}

@Injectable()
export class SecurityPenetrationTestsService {
  private readonly logger = new Logger(SecurityPenetrationTestsService.name);
  private readonly engineClient = new PentestEngineClient();

  constructor(private readonly credentialVaultService: CredentialVaultService) {}

  private readonly canonicalWebhookPath = '/v1/security-penetration-tests/webhook';
  private readonly defaultWebhookBaseUrl = 'https://api.matproof.com';
  private readonly defaultMatproofWebhookHosts = new Set([
    'api.matproof.com',
    'api.staging.matproof.com',
    'localhost:3333',
  ]);

  private get defaultWebhookBase() {
    return (
      process.env.SECURITY_PENETRATION_TESTS_WEBHOOK_URL?.trim() ||
      this.defaultWebhookBaseUrl
    );
  }

  async listReports(organizationId: string): Promise<SecurityPenetrationTest[]> {
    // Fetch everything Sentinel has for this tenant. Sentinel enforces tenant
    // isolation via X-Tenant-Id, so we only get this org's scans.
    const reports = await this.engineClient.listPentests(organizationId);

    // Self-healing: ensure every scan Sentinel returned has a marker row
    // locally. Missing markers appear when a scan was created by something
    // other than the frontend POST — the scan_schedules ticker, a CLI call,
    // a direct Sentinel API client, etc. Without the marker, the finding-
    // level auth checks (resolveOrganizationForRun) fail and the row is
    // hidden from the list. Upserting here keeps the local tracking table
    // in sync with Sentinel without requiring webhook changes.
    if (reports.length > 0) {
      const ownedRunIds = await this.listOwnedRunIds(organizationId);
      const missing = reports.filter((r) => !ownedRunIds.has(r.id));
      if (missing.length > 0) {
        await Promise.all(
          missing.map((r) =>
            db.securityPenetrationTestRun
              .upsert({
                where: { providerRunId: r.id },
                create: { organizationId, providerRunId: r.id },
                update: {},
              })
              .catch((err) => {
                this.logger.warn(
                  `Failed to backfill marker for ${r.id}: ${err instanceof Error ? err.message : String(err)}`,
                );
              }),
          ),
        );
      }
    }

    return reports.map((report) => this.mapEngineRunToSecurityPenetrationTest(report));
  }

  /**
   * Resolve the email address Sentinel should send the scan-completion report
   * to. Priority: explicit override → scan-initiator's email → first org
   * owner's email. Returns undefined if none can be resolved (e.g. service-
   * token auth on an org with no owner) — Sentinel will then silently skip
   * the customer email.
   */
  private async resolveNotificationEmail(
    organizationId: string,
    actorEmail: string | null | undefined,
    override?: string | null,
  ): Promise<string | undefined> {
    if (override && override.trim().length > 0) return override.trim();
    if (actorEmail && actorEmail.trim().length > 0) return actorEmail.trim();

    // Fall back to first org owner (Member.role contains comma-separated roles)
    const owners = await db.member.findMany({
      where: {
        organizationId,
        deactivated: false,
        role: { contains: 'owner' },
      },
      select: { user: { select: { email: true } } },
      take: 5,
    });
    for (const m of owners) {
      const email = m.user?.email;
      if (email && email.trim().length > 0) return email.trim();
    }
    return undefined;
  }

  async createReport(
    organizationId: string,
    payload: CreatePenetrationTestDto,
    actorEmail?: string | null,
    // When this scan is a verification retest, the linkage is written by the
    // same retried upsert as the ownership marker — never as a separate
    // after-the-fact update, or a DB blip would leave a running retest that
    // the webhook handler treats as a normal scan (duplicate compliance
    // findings + partial-scan control evidence).
    retestLinkage?: { parentRunId: string; retestFindingExternalIds: string[] },
    // ATT&CK scenario run: forwards runKind=scenario + the resolved scenario
    // definition to the engine, and stamps runKind + scenarioTemplateId on the
    // local ownership row so the webhook + UI know this run is a scenario.
    scenarioRun?: {
      scenarioTemplateId: string;
      scenario: {
        templateId: string;
        name: string;
        threatActor: string;
        objective: string;
        attackTactics: string[];
        attackTechniques: string[];
      };
    },
  ): Promise<SecurityPenetrationTest> {
    const recent = await db.securityPenetrationTestRun.findFirst({
      where: {
        organizationId,
        createdAt: { gte: new Date(Date.now() - 30_000) },
      },
      select: { id: true, createdAt: true },
    });
    if (recent) {
      throw new ConflictException(
        'A penetration test was started for this organization in the last 30 seconds. Please wait before starting another scan.',
      );
    }

    // Security: a run may only target a domain the org has proven it owns
    // (Security → Targets). Closes the gap where the engine's own ownership
    // check is bypassed on some envs. Retests inherit an already-validated
    // parent target, so they're exempt. SKIP_TARGET_OWNERSHIP_CHECK=true is set
    // on STAGING only (so we can test against on-box benchmarks like Juice
    // Shop); prod never sets it, so prod always enforces.
    if (!retestLinkage && process.env.SKIP_TARGET_OWNERSHIP_CHECK !== 'true') {
      await this.assertTargetsOwned(
        organizationId,
        payload.targetUrl,
        payload.additionalTargets,
      );
    }

    const resolvedWebhookUrl = this.resolveWebhookUrl(payload.webhookUrl);
    const resolvedNotificationEmail = await this.resolveNotificationEmail(
      organizationId,
      actorEmail,
    );

    const sanitizedPayload: {
      targetUrl: string;
      repoUrl?: string;
      githubToken?: string;
      configYaml?: string;
      pipelineTesting?: boolean;
      testMode?: boolean;
      workspace?: string;
      webhookUrl?: string;
      notificationEmail?: string;
      authHeaders?: Record<string, string>;
      parentScanId?: string;
      retestFindings?: string[];
      additionalTargets?: string[];
      pushFindingsToGithub?: boolean;
      authenticatedTestingConsent?: boolean;
      authActiveMode?: boolean;
      runKind?: 'pentest' | 'scenario';
      scenario?: {
        templateId: string;
        name: string;
        threatActor: string;
        objective: string;
        attackTactics: string[];
        attackTechniques: string[];
      };
      auth?: {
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
    } = {
      targetUrl: payload.targetUrl,
      repoUrl: payload.repoUrl,
      githubToken: payload.githubToken,
      configYaml: payload.configYaml,
      pipelineTesting: payload.pipelineTesting,
      testMode: payload.testMode,
      workspace: payload.workspace,
      webhookUrl: resolvedWebhookUrl,
      notificationEmail: resolvedNotificationEmail,
      authHeaders: payload.authHeaders,
      parentScanId: payload.parentScanId,
      retestFindings: payload.retestFindings,
      additionalTargets: payload.additionalTargets,
      pushFindingsToGithub: payload.pushFindingsToGithub,
      // Grey-box: forwarded to the engine, which encrypts at rest + deletes on
      // completion. Never persisted locally, never logged, never echoed back.
      authenticatedTestingConsent: payload.authenticatedTestingConsent,
      authActiveMode: payload.authActiveMode,
      runKind: scenarioRun ? 'scenario' : undefined,
      scenario: scenarioRun?.scenario,
      auth: payload.auth,
    };

    if (
      payload.repoUrl?.startsWith('https://github.com/') &&
      !sanitizedPayload.githubToken
    ) {
      sanitizedPayload.githubToken =
        (await this.getGithubTokenForOrg(organizationId)) ?? undefined;
    }

    const createdReport = await this.engineClient.createPentest(organizationId, sanitizedPayload);

    const providerRunId = createdReport.id;

    if (!providerRunId) {
      throw new HttpException(
        { error: 'Create response missing report identifier' },
        HttpStatus.BAD_GATEWAY,
      );
    }
    const webhookToken = createdReport.webhookToken;

    if (
      resolvedWebhookUrl &&
      this.isMatproofWebhookUrl(resolvedWebhookUrl) &&
      !webhookToken
    ) {
      throw new HttpException(
        {
          error:
            'Penetration test was created at provider but webhook handshake token was missing',
        },
        HttpStatus.BAD_GATEWAY,
      );
    }

    if (
      resolvedWebhookUrl &&
      this.isMatproofWebhookUrl(resolvedWebhookUrl) &&
      webhookToken
    ) {
      const handshakePersisted = await this.persistWebhookHandshakeWithRetry(
        organizationId,
        providerRunId,
        webhookToken,
      );
      if (!handshakePersisted) {
        throw new HttpException(
          {
            error:
              'Penetration test was created at provider but webhook handshake could not be persisted',
          },
          HttpStatus.BAD_GATEWAY,
        );
      }
    }

    const ownershipPersisted = await this.persistRunOwnershipWithRetry(
      organizationId,
      providerRunId,
      retestLinkage,
      scenarioRun
        ? { runKind: 'scenario', scenarioTemplateId: scenarioRun.scenarioTemplateId }
        : undefined,
    );
    if (!ownershipPersisted) {
      throw new HttpException(
        {
          error:
            'Penetration test was created at provider but ownership mapping could not be persisted',
        },
        HttpStatus.BAD_GATEWAY,
      );
    }

    return this.mapEngineRunToSecurityPenetrationTest(createdReport);
  }

  /**
   * Launch a threat-led ATT&CK scenario run (DORA Art. 25). Resolves the
   * catalog template (platform-seeded or this org's custom), builds the
   * scenario definition, and dispatches it to the engine as a runKind=scenario
   * scan. The engine walks the kill-chain and mirrors per-technique results
   * back via the completion webhook (see mirrorScenarioResults).
   */
  async createScenarioRun(
    organizationId: string,
    scenarioTemplateId: string,
    options: {
      targetUrl: string;
      testMode?: boolean;
      additionalTargets?: string[];
      authHeaders?: Record<string, string>;
      authenticatedTestingConsent?: boolean;
      authActiveMode?: boolean;
      auth?: AuthConfigDto;
    },
    actorEmail?: string | null,
  ): Promise<SecurityPenetrationTest> {
    // Premium add-on: running a scenario requires the threat-led-testing
    // entitlement (the Scenarios catalog is visible to pentest orgs as an
    // upsell, but the billable RUN is fail-closed here). Mirrors shadow-ai.
    if (!(await hasModule(db, organizationId, 'threat-led-testing'))) {
      throw new ForbiddenException(
        'Threat-Led Scenario Testing is not enabled for this organization.',
      );
    }

    // Platform catalog (organizationId = null) + this org's custom scenarios.
    const template = await db.scenarioTemplate.findFirst({
      where: {
        id: scenarioTemplateId,
        isActive: true,
        OR: [{ organizationId: null }, { organizationId }],
      },
      select: {
        id: true,
        name: true,
        threatActor: true,
        objective: true,
        attackTactics: true,
        attackTechniques: true,
      },
    });
    if (!template) {
      throw new HttpException({ error: 'Scenario not found' }, HttpStatus.NOT_FOUND);
    }
    if (template.attackTechniques.length === 0) {
      throw new HttpException(
        { error: 'Scenario has no ATT&CK techniques defined' },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const scenario = {
      templateId: template.id,
      name: template.name,
      threatActor: template.threatActor,
      objective: template.objective,
      attackTactics: template.attackTactics,
      attackTechniques: template.attackTechniques,
    };

    const createPayload: CreatePenetrationTestDto = {
      targetUrl: options.targetUrl,
      testMode: options.testMode,
      additionalTargets: options.additionalTargets,
      authHeaders: options.authHeaders,
      authenticatedTestingConsent: options.authenticatedTestingConsent,
      authActiveMode: options.authActiveMode,
      auth: options.auth,
    };

    return this.createReport(organizationId, createPayload, actorEmail, undefined, {
      scenarioTemplateId: template.id,
      scenario,
    });
  }

  /**
   * Fetch the ATT&CK kill-chain (scenario definition + per-technique results)
   * for a scenario run. Proxies the engine, which holds the live results during
   * the run and the durable record after. Ownership-checked.
   */
  async getScenarioResults(organizationId: string, reportId: string) {
    await this.assertRunOwnership(organizationId, reportId);
    return this.engineClient.getScenarioResults(organizationId, reportId);
  }

  /**
   * Remediation verification ("Verify fix"): launch a focused engine retest
   * of one finding from a completed run. The engine runs only the agent that
   * produced the finding, skips the validator, and auto-marks the parent
   * finding REMEDIATED if it no longer reproduces; the completion webhook
   * then reconciles the compliance Finding + Corrective Action (see
   * reconcileRetestOutcome).
   *
   * Target/repo are inherited from the parent run. Grey-box credentials must
   * be re-supplied by the caller because the parent scan's credentials were
   * deleted on completion (by design). Retests are always read-only.
   */
  async verifyFindingFix(
    organizationId: string,
    reportId: string,
    externalId: string,
    options: { auth?: AuthConfigDto } = {},
    actorEmail?: string | null,
  ): Promise<SecurityPenetrationTest> {
    await this.assertRunOwnership(organizationId, reportId);

    const parentRow = await db.securityPenetrationTestRun.findUnique({
      where: { providerRunId: reportId },
      select: { id: true, parentRunId: true },
    });
    if (!parentRow) {
      throw new HttpException({ error: 'Report not found' }, HttpStatus.NOT_FOUND);
    }
    // No retest-of-a-retest chains — verify against the original run.
    if (parentRow.parentRunId) {
      throw new BadRequestException(
        'This run is itself a verification retest. Verify the finding on its original run instead.',
      );
    }

    const parentRun = await this.engineClient.getPentest(organizationId, reportId);
    if (parentRun.status !== 'completed') {
      throw new BadRequestException(
        'Fix verification requires a completed parent scan.',
      );
    }

    // HARD requirement, not a UI hint: if the parent ran authenticated, the
    // retest must too. The engine continues unauthenticated when login is
    // missing/fails, an auth-gated finding then "no longer reproduces", and
    // the reconciler would record a FALSE fix-verified into the audit trail.
    const parentWasAuthenticated = Boolean(
      (parentRun as Record<string, unknown>)['authenticatedTestingConsent'],
    );
    if (parentWasAuthenticated && !options.auth) {
      throw new BadRequestException(
        'The original scan ran authenticated and its credentials were deleted on completion. ' +
          'Re-supply login credentials to verify this finding — an unauthenticated retest ' +
          'could falsely mark the fix as verified.',
      );
    }

    const parentFindings = await this.engineClient.listScanFindings(
      organizationId,
      reportId,
    );
    const targetFinding = parentFindings.find((f) => f.externalId === externalId);
    if (!targetFinding) {
      throw new HttpException(
        { error: 'Finding not found on this run' },
        HttpStatus.NOT_FOUND,
      );
    }
    if (targetFinding.status !== 'CONFIRMED') {
      throw new ConflictException(
        `Finding is already marked ${targetFinding.status.toLowerCase().replace(/_/g, ' ')} — there is nothing to verify.`,
      );
    }

    // No double-fire: refuse while a verification retest for this finding is
    // still running. (createReport's 30s org-wide guard also applies.)
    const priorRetest = await db.securityPenetrationTestRun.findFirst({
      where: {
        parentRunId: parentRow.id,
        retestFindingExternalIds: { array_contains: [externalId] },
      },
      orderBy: { createdAt: 'desc' },
      select: { providerRunId: true },
    });
    if (priorRetest) {
      try {
        const prior = await this.engineClient.getPentest(
          organizationId,
          priorRetest.providerRunId,
        );
        if (!['completed', 'failed', 'cancelled'].includes(prior.status)) {
          throw new ConflictException(
            'A verification retest for this finding is already running.',
          );
        }
      } catch (error) {
        if (error instanceof ConflictException) throw error;
        const status = error instanceof HttpException ? error.getStatus() : null;
        if (status !== HttpStatus.NOT_FOUND) {
          // Engine unreachable / 5xx — we can't tell whether a retest is
          // already running, so refuse rather than risk a double-fire.
          throw error;
        }
        // 404: engine no longer knows the prior retest (deleted) — proceed.
      }
    }

    const retestPayload: CreatePenetrationTestDto = {
      targetUrl: parentRun.targetUrl,
      repoUrl: parentRun.repoUrl ?? undefined,
      parentScanId: reportId,
      retestFindings: [externalId],
      // Read-only is non-negotiable on verification retests.
      ...(options.auth
        ? {
            authenticatedTestingConsent: true,
            authActiveMode: false,
            auth: options.auth,
          }
        : {}),
    };

    // The retest linkage rides the ownership upsert inside createReport
    // (retried, 502 on failure) so the webhook handler can never see a
    // linkage-less retest run.
    const retest = await this.createReport(
      organizationId,
      retestPayload,
      actorEmail,
      { parentRunId: parentRow.id, retestFindingExternalIds: [externalId] },
    );

    this.logger.log(
      `[Retest] org=${organizationId} launched verification retest=${retest.id} for finding=${externalId} on parent=${reportId}`,
    );

    return retest;
  }

  /**
   * "Verify fix" entry point for the compliance side: resolve a compliance
   * Finding (raised by the pentest → compliance loop) back to its engine run
   * + external id, then launch the same focused retest.
   */
  async verifyFindingFixByComplianceFinding(
    organizationId: string,
    findingId: string,
    options: { auth?: AuthConfigDto } = {},
    actorEmail?: string | null,
  ): Promise<SecurityPenetrationTest> {
    const finding = await db.finding.findFirst({
      where: { id: findingId, organizationId, scope: 'security' },
      select: {
        pentestFindingExternalId: true,
        testRun: { select: { providerRunId: true } },
      },
    });
    if (!finding?.pentestFindingExternalId || !finding.testRun) {
      throw new HttpException(
        { error: 'Finding is not linked to a penetration test run' },
        HttpStatus.NOT_FOUND,
      );
    }
    return this.verifyFindingFix(
      organizationId,
      finding.testRun.providerRunId,
      finding.pentestFindingExternalId,
      options,
      actorEmail,
    );
  }

  async listGithubRepos(
    organizationId: string,
  ): Promise<{ repos: GithubRepo[]; connected: boolean; authStrategy?: string }> {
    const strategy = await this.getGithubAuthStrategy(organizationId);
    if (!strategy) {
      return { repos: [], connected: false };
    }

    // GitHub App: use /installation/repositories — returns only repos the
    // customer explicitly selected during install, no third-party-policy issue.
    if (strategy === 'github_app') {
      const provider = await db.integrationProvider.findUnique({
        where: { slug: 'github' },
        select: { id: true },
      });
      const connection = provider
        ? await db.integrationConnection.findFirst({
            where: { providerId: provider.id, organizationId, status: 'active' },
            select: { metadata: true },
          })
        : null;
      const meta = connection?.metadata as { installationId?: number } | null;
      const installationId = meta?.installationId;
      if (typeof installationId !== 'number') {
        return { repos: [], connected: true, authStrategy: strategy };
      }
      try {
        const { listInstallationRepos } = await import('./github-app-auth.js' as './github-app-auth');
        const repos = await listInstallationRepos(installationId);
        return { repos, connected: true, authStrategy: strategy };
      } catch (err) {
        this.logger.error(
          `Failed to list installation repos for org=${organizationId}`,
          err instanceof Error ? err.message : String(err),
        );
        return { repos: [], connected: true, authStrategy: strategy };
      }
    }

    // OAuth / PAT: existing /user/repos path.
    const token = await this.getGithubTokenForOrg(organizationId);
    if (!token) {
      return { repos: [], connected: false };
    }

    try {
      const response = await fetch(
        'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member',
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
          },
        },
      );

      if (!response.ok) {
        this.logger.warn(
          `GitHub repos API returned ${response.status} for org=${organizationId}`,
        );
        return { repos: [], connected: true, authStrategy: strategy };
      }

      const raw = (await response.json()) as Array<Record<string, unknown>>;
      const repos: GithubRepo[] = raw.map((r) => ({
        id: r.id as number,
        name: r.name as string,
        fullName: r.full_name as string,
        private: r.private as boolean,
        htmlUrl: r.html_url as string,
      }));

      return { repos, connected: true, authStrategy: strategy };
    } catch (error) {
      this.logger.error(
        `Failed to fetch GitHub repos for org=${organizationId}`,
        error instanceof Error ? error.message : String(error),
      );
      return { repos: [], connected: true, authStrategy: strategy };
    }
  }

  /**
   * Returns the URL to send users to so they can install our GitHub App on
   * their account or org. Encodes org id as `state` so the callback can
   * route the resulting installation_id back to the right tenant.
   */
  getGithubAppInstallUrl(organizationId: string): { url: string } {
    // Lazy require so test runs without env don't break.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getAppInstallUrl } = require('./github-app-auth') as typeof import('./github-app-auth');
    return { url: getAppInstallUrl(organizationId) };
  }

  /**
   * Handle GitHub's redirect after an Install. GitHub appends
   * ?installation_id=...&setup_action=install&state=<orgId> to the URL.
   * We resolve the org from state, then persist an IntegrationConnection
   * with authStrategy=github_app and the installation_id in metadata.
   * No client secret needed — we never exchange a user token here.
   */
  async handleGithubAppCallback(params: {
    installationId: number;
    setupAction: string;
    state: string;
  }): Promise<{ ok: true; orgId: string } | { ok: false; error: string }> {
    const { installationId, setupAction, state } = params;
    if (!state) return { ok: false, error: 'Missing state — cannot route installation to an org.' };
    if (setupAction !== 'install' && setupAction !== 'update') {
      return { ok: false, error: `Unexpected setup_action: ${setupAction}` };
    }

    const provider = await db.integrationProvider.findUnique({
      where: { slug: 'github' },
      select: { id: true },
    });
    if (!provider) return { ok: false, error: 'GitHub provider not registered.' };

    const org = await db.organization.findUnique({ where: { id: state }, select: { id: true } });
    if (!org) return { ok: false, error: 'Organization in state token not found.' };

    let connection = await db.integrationConnection.findFirst({
      where: { providerId: provider.id, organizationId: org.id },
      select: { id: true },
    });

    const metadata = { source: 'github_app', installationId } as const;
    if (!connection) {
      connection = await db.integrationConnection.create({
        data: {
          providerId: provider.id,
          organizationId: org.id,
          authStrategy: 'github_app',
          status: 'active',
          metadata,
        },
        select: { id: true },
      });
    } else {
      await db.integrationConnection.update({
        where: { id: connection.id },
        data: {
          authStrategy: 'github_app',
          status: 'active',
          metadata,
          errorMessage: null,
        },
      });
    }

    return { ok: true, orgId: org.id };
  }

  async getReport(organizationId: string, id: string): Promise<SecurityPenetrationTest> {
    await this.assertRunOwnership(organizationId, id);
    const report = await this.engineClient.getPentest(organizationId, id);
    return this.mapEngineRunToSecurityPenetrationTest(report);
  }

  async getReportProgress(
    organizationId: string,
    id: string,
  ): Promise<PentestProgress> {
    await this.assertRunOwnership(organizationId, id);
    return this.engineClient.getPentestProgress(organizationId, id);
  }

  async getReportOutput(organizationId: string, id: string): Promise<BinaryArtifact> {
    await this.getReport(organizationId, id);

    const response = await this.engineClient.getPentestReportRaw(organizationId, id);

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('Content-Type') || 'text/markdown; charset=utf-8',
      contentDisposition: response.headers.get('Content-Disposition'),
    };
  }

  // ─── Target ownership verification ──

  /** Walk the host's domain tree against the org's verified domains — a verified
   *  `example.com` authorizes `app.example.com`. Mirrors the engine's
   *  isTargetAuthorized so app + engine agree. */
  private hostCoveredByVerified(host: string, verified: Set<string>): boolean {
    const parts = host.toLowerCase().split('.');
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (verified.has(parts.slice(i).join('.'))) return true;
    }
    return false;
  }

  /** Reject a run whose target (or any additional target) is not an
   *  ownership-verified domain for the org. */
  private async assertTargetsOwned(
    organizationId: string,
    targetUrl: string,
    additionalTargets?: string[],
  ): Promise<void> {
    const targets = await this.listTargets(organizationId);
    const verified = new Set(
      targets.filter((t) => t.verified).map((t) => t.domain.toLowerCase()),
    );
    for (const u of [targetUrl, ...(additionalTargets ?? [])]) {
      let host: string;
      try {
        host = new URL(u).hostname;
      } catch {
        throw new BadRequestException(`Invalid target URL: ${u}`);
      }
      if (!this.hostCoveredByVerified(host, verified)) {
        throw new ForbiddenException(
          `Target "${host}" is not an ownership-verified domain for your organization. ` +
            'Verify the domain under Security → Targets before scanning it.',
        );
      }
    }
  }

  async listTargets(organizationId: string) {
    return this.engineClient.listTargets(organizationId);
  }

  async createTarget(organizationId: string, domain: string) {
    if (!domain || typeof domain !== 'string') {
      throw new BadRequestException('domain is required');
    }
    return this.engineClient.createTarget(organizationId, domain);
  }

  async verifyTarget(organizationId: string, domain: string) {
    return this.engineClient.verifyTarget(organizationId, domain);
  }

  async getReportPdf(organizationId: string, id: string): Promise<BinaryArtifact> {
    await this.getReport(organizationId, id);

    const response = await this.engineClient.getPentestReportPdf(organizationId, id);

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('Content-Type') || 'application/pdf',
      contentDisposition:
        response.headers.get('Content-Disposition') ||
        `attachment; filename="penetration-test-${id}.pdf"`,
    };
  }

  // ─── Continuous testing (scan schedules) ──

  async listSchedules(organizationId: string) {
    return this.engineClient.listSchedules(organizationId);
  }

  async createSchedule(
    organizationId: string,
    payload: Parameters<PentestEngineClient['createSchedule']>[1],
    actorEmail?: string | null,
  ) {
    if (!payload?.targetUrl) throw new BadRequestException('targetUrl is required');
    if (!payload?.name) throw new BadRequestException('name is required');
    if (!payload?.cadence) throw new BadRequestException('cadence is required');

    // Security: recurring scans must also target an ownership-verified domain.
    if (process.env.SKIP_TARGET_OWNERSHIP_CHECK !== 'true') {
      await this.assertTargetsOwned(organizationId, payload.targetUrl);
    }

    // Default notificationEmail to the scheduler-creator (or first org owner)
    // when the caller didn't pass one — so scheduled scans email someone by
    // default. updateSchedule preserves whatever the customer sets later.
    const resolvedNotificationEmail = await this.resolveNotificationEmail(
      organizationId,
      actorEmail,
      payload.notificationEmail,
    );

    return this.engineClient.createSchedule(organizationId, {
      ...payload,
      notificationEmail: resolvedNotificationEmail,
    });
  }

  async getSchedule(organizationId: string, id: string) {
    return this.engineClient.getSchedule(organizationId, id);
  }

  async updateSchedule(
    organizationId: string,
    id: string,
    patch: Parameters<PentestEngineClient['updateSchedule']>[2],
  ) {
    return this.engineClient.updateSchedule(organizationId, id, patch);
  }

  async deleteSchedule(organizationId: string, id: string) {
    return this.engineClient.deleteSchedule(organizationId, id);
  }

  async deletePentest(organizationId: string, id: string): Promise<{ deleted: number }> {
    // Ownership check: will 404 if the scan doesn't belong to this org
    await this.engineClient.getPentest(organizationId, id);
    return this.engineClient.deletePentest(organizationId, id);
  }

  async listReportFindings(organizationId: string, id: string) {
    await this.assertRunOwnership(organizationId, id);
    return this.engineClient.listScanFindings(organizationId, id);
  }

  async getReportSarif(organizationId: string, id: string): Promise<BinaryArtifact> {
    await this.getReport(organizationId, id);

    const response = await this.engineClient.getPentestReportSarif(organizationId, id);

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('Content-Type') || 'application/sarif+json',
      contentDisposition:
        response.headers.get('Content-Disposition') ||
        `attachment; filename="penetration-test-${id}.sarif"`,
    };
  }

  async handleWebhook(
    payload: unknown,
    metadata: WebhookRequestMetadata = {},
  ): Promise<{
    success: true;
    organizationId: string;
    reportId?: string;
    status?: string;
    eventType: WebhookEventType;
    duplicate?: true;
    report?: {
      costUsd: number;
      durationMs: number;
      agentCount: number;
      hasMarkdown: true;
    };
    failure?: {
      error: string;
      failedAt: string;
    };
  }> {
    if (!this.isRecord(payload)) {
      throw new BadRequestException('Invalid webhook payload');
    }

    const completedEvent = this.extractCompletedWebhookPayload(payload);
    const failedEvent = this.extractFailedWebhookPayload(payload);

    const payloadReportId =
      completedEvent?.runId ??
      failedEvent?.runId ??
      this.extractStringField(payload, 'runId');

    if (!payloadReportId) {
      throw new BadRequestException('Webhook payload must include a report id');
    }

    const organizationId = await this.resolveOrganizationForRun(payloadReportId);

    // Resolve the retest marker BEFORE the handshake records the event id: a
    // DB failure here must fail the whole webhook (non-2xx → Sentinel retries
    // with the same event id). Once the id is recorded, a retry is treated as
    // a duplicate and the completion side effects would be lost — and a
    // silently-defaulted isRetest=false would run the normal writers on a
    // partial retest scan (duplicate findings, bogus control evidence).
    const retestMarker = completedEvent
      ? await db.securityPenetrationTestRun.findUnique({
          where: { providerRunId: payloadReportId },
          select: { parentRunId: true },
        })
      : null;
    const isRetest = Boolean(retestMarker?.parentRunId);

    const duplicate = await this.verifyAndRecordWebhookHandshake({
      organizationId,
      reportId: payloadReportId,
      payload,
      webhookToken: metadata.webhookToken,
      eventId: metadata.eventId,
    });

    const payloadStatus =
      this.extractStringField(payload, 'status') ||
      this.extractStringField(payload, 'reportStatus') ||
      (completedEvent ? 'completed' : undefined) ||
      (failedEvent ? 'failed' : undefined);

    const eventType: WebhookEventType = completedEvent ? 'completed' : failedEvent ? 'failed' : 'status';

    this.logger.log(
      `[Webhook] Received penetration test ${eventType} event for org=${organizationId}${payloadReportId ? ` run=${payloadReportId}` : ''} status=${payloadStatus ?? 'unknown'}`,
    );

    // A completed verification retest reconciles the PARENT run's compliance
    // records instead of the normal completed-scan writers: a focused retest
    // is a partial scan, so raising fresh point-in-time findings / control
    // evidence from it would duplicate open records and misrepresent agent
    // coverage on the framework pages.
    if (completedEvent && !duplicate && isRetest) {
      // Same fire-and-forget shape as the writers below.
      void this.reconcileRetestOutcome(organizationId, payloadReportId).catch(
        (error) => {
          this.logger.error(
            `[Webhook] Failed to reconcile retest outcome for run=${payloadReportId}: ${error instanceof Error ? error.message : String(error)}`,
          );
        },
      );
    }

    if (completedEvent && !duplicate && !isRetest) {
      // Fire-and-forget: never let evidence-write failures block the webhook
      // ack. Sentinel will retry the scan-complete event on non-2xx.
      void this.writeControlEvidenceForCompletedScan(
        organizationId,
        payloadReportId,
      ).catch((error) => {
        this.logger.error(
          `[Webhook] Failed to write control evidence for run=${payloadReportId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      });

      // Push CRITICAL/HIGH/MEDIUM findings into the compliance Findings
      // register + auto-open Corrective Actions — but only for orgs that
      // actually have the compliance product (gated inside). Pentest-only
      // customers are a no-op. Same fire-and-forget shape.
      void this.pushFindingsToComplianceRegister(organizationId, payloadReportId).catch(
        (error) => {
          this.logger.error(
            `[Webhook] Failed to push findings to compliance register for run=${payloadReportId}: ${error instanceof Error ? error.message : String(error)}`,
          );
        },
      );

      // ATT&CK scenario runs: mirror the engine's compact per-technique results
      // into ScenarioTechniqueResult for the kill-chain view + coverage matrix.
      // No-op for normal pentests (payload carries no scenarioResults). Same
      // fire-and-forget shape — never block the webhook ack.
      void this.mirrorScenarioResults(organizationId, payloadReportId, payload).catch(
        (error) => {
          this.logger.error(
            `[Webhook] Failed to mirror scenario results for run=${payloadReportId}: ${error instanceof Error ? error.message : String(error)}`,
          );
        },
      );

      // Optional: push CRITICAL/HIGH findings as GitHub Issues if the
      // customer opted in at scan creation. Same fire-and-forget shape.
      const pushFindings = payload['pushFindingsToGithub'] === true;
      const repoUrl = typeof payload['repoUrl'] === 'string' ? payload['repoUrl'] : null;
      if (pushFindings && repoUrl) {
        void this.pushFindingsToGithubIssues(organizationId, payloadReportId, repoUrl).catch(
          (error) => {
            this.logger.error(
              `[Webhook] Failed to push findings to GitHub issues for run=${payloadReportId}: ${error instanceof Error ? error.message : String(error)}`,
            );
          },
        );
      }
    }

    return {
      success: true,
      organizationId,
      eventType,
      ...(payloadReportId ? { reportId: payloadReportId } : {}),
      ...(payloadStatus ? { status: payloadStatus } : {}),
      ...(duplicate ? ({ duplicate: true } as const) : {}),
      ...(completedEvent
        ? {
            report: {
              costUsd: completedEvent.report.costUsd,
              durationMs: completedEvent.report.durationMs,
              agentCount: completedEvent.report.agentCount,
              hasMarkdown: true as const,
            },
          }
        : {}),
      ...(failedEvent
        ? {
            failure: {
              error: failedEvent.error,
              failedAt: failedEvent.failedAt,
            },
          }
        : {}),
    };
  }

  /**
   * Mirror the engine's compact scenario technique results (sent on the
   * completion webhook as `scenarioResults`) into ScenarioTechniqueResult,
   * keyed by [testRunId, techniqueId]. Full evidence stays Sentinel-side;
   * here we store the compact pointer (status + evidenceSummary + finding link)
   * that powers the live kill-chain view + cross-run ATT&CK coverage matrix.
   * No-op when the payload carries no scenarioResults (normal pentests).
   */
  private async mirrorScenarioResults(
    organizationId: string,
    providerRunId: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const raw = payload['scenarioResults'];
    if (!Array.isArray(raw) || raw.length === 0) return;

    const run = await db.securityPenetrationTestRun.findUnique({
      where: { providerRunId },
      select: { id: true },
    });
    if (!run) {
      this.logger.warn(
        `[Webhook] scenarioResults received for run=${providerRunId} but no SecurityPenetrationTestRun row found — skipping`,
      );
      return;
    }

    const allowedStatuses = new Set([
      'attempted', 'succeeded', 'blocked', 'detected', 'not_run',
    ]);
    let written = 0;
    for (const entry of raw) {
      if (!this.isRecord(entry)) continue;
      const tacticId = this.extractStringField(entry, 'tacticId');
      const techniqueId = this.extractStringField(entry, 'techniqueId');
      const techniqueName = this.extractStringField(entry, 'techniqueName');
      const statusRaw = this.extractStringField(entry, 'status');
      if (!techniqueId || !tacticId || !techniqueName || !statusRaw) continue;
      const status = allowedStatuses.has(statusRaw) ? statusRaw : 'attempted';
      const evidenceSummary = this.extractStringField(entry, 'evidenceSummary');
      const findingExternalId = this.extractStringField(entry, 'findingExternalId');
      const evidence = {
        ...(evidenceSummary ? { outputExcerpt: evidenceSummary } : {}),
        ...(findingExternalId ? { findingIds: [findingExternalId] } : {}),
      };

      await db.scenarioTechniqueResult.upsert({
        where: { testRunId_techniqueId: { testRunId: run.id, techniqueId } },
        create: {
          testRunId: run.id,
          tacticId,
          techniqueId,
          techniqueName,
          status,
          evidence: Object.keys(evidence).length ? evidence : undefined,
        },
        update: {
          tacticId,
          techniqueName,
          status,
          evidence: Object.keys(evidence).length ? evidence : undefined,
        },
      });
      written += 1;
    }
    this.logger.log(
      `[Webhook] Mirrored ${written} scenario technique result(s) for run=${providerRunId} (org=${organizationId})`,
    );
  }

  /**
   * Fetch findings from Sentinel for a completed scan, group by agent, look
   * up matching framework requirements via AGENT_TO_REQUIREMENTS, and upsert
   * one PentestControlEvidence row per (testRun, requirement, agent). Lets
   * the framework page show pentest evidence without joining Sentinel data
   * at read time.
   *
   * `passed` is true iff there are zero CRITICAL and zero HIGH findings for
   * that agent. INFO/MEDIUM/LOW findings are counted but don't fail the
   * control — they show as warnings on the evidence row.
   */
  private async writeControlEvidenceForCompletedScan(
    organizationId: string,
    providerRunId: string,
  ): Promise<void> {
    const testRun = await db.securityPenetrationTestRun.findUnique({
      where: { providerRunId },
      select: { id: true },
    });

    if (!testRun) {
      this.logger.warn(
        `[Evidence] Skipping evidence write for run=${providerRunId} — no SecurityPenetrationTestRun row found`,
      );
      return;
    }

    let findings: PentestFinding[];
    try {
      findings = await this.engineClient.listScanFindings(organizationId, providerRunId);
    } catch (error) {
      this.logger.error(
        `[Evidence] Failed to fetch findings from Sentinel for run=${providerRunId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    // Group findings by agent, filtering to agents we have mappings for.
    const findingsByAgent = new Map<SentinelAgent, PentestFinding[]>();
    for (const finding of findings) {
      if (!isSentinelAgent(finding.agent)) continue;
      const existing = findingsByAgent.get(finding.agent) ?? [];
      existing.push(finding);
      findingsByAgent.set(finding.agent, existing);
    }

    // v1: only write evidence for agents that returned findings. Agents
    // that ran clean (zero findings) won't get a passing evidence row yet —
    // requires the scan progress endpoint to know "agent X ran but was
    // clean" vs "agent X never executed". Refine in v2.
    const scanCompletedAt = new Date();
    let evidenceWritten = 0;

    for (const [agent, agentFindings] of findingsByAgent) {
      const counts = {
        criticalCount: agentFindings.filter((f) => f.severity === 'CRITICAL').length,
        highCount: agentFindings.filter((f) => f.severity === 'HIGH').length,
        mediumCount: agentFindings.filter((f) => f.severity === 'MEDIUM').length,
        lowCount: agentFindings.filter((f) => f.severity === 'LOW').length,
      };
      const passed = counts.criticalCount === 0 && counts.highCount === 0;
      const details = {
        findingIds: agentFindings.map((f) => ({
          id: f.id,
          severity: f.severity,
          title: f.title,
          cweId: f.cweId,
        })),
      };

      const requirements = await db.frameworkEditorRequirement.findMany({
        where: buildRequirementWhere(AGENT_TO_REQUIREMENTS[agent]),
        select: { id: true },
      });

      for (const requirement of requirements) {
        await db.pentestControlEvidence.upsert({
          where: {
            testRunId_requirementId_agentName: {
              testRunId: testRun.id,
              requirementId: requirement.id,
              agentName: agent,
            },
          },
          create: {
            testRunId: testRun.id,
            requirementId: requirement.id,
            agentName: agent,
            passed,
            ...counts,
            details,
            scanCompletedAt,
          },
          update: {
            passed,
            ...counts,
            details,
            scanCompletedAt,
          },
        });
        evidenceWritten++;
      }
    }

    this.logger.log(
      `[Evidence] Wrote ${evidenceWritten} PentestControlEvidence rows for run=${providerRunId} across ${findingsByAgent.size} agents`,
    );
  }

  /**
   * Turn a completed scan's CRITICAL/HIGH/MEDIUM findings into governed
   * compliance records: a Finding (scope = security) plus an auto-opened
   * Corrective Action with a severity-based due date. This is the
   * pentest → compliance "remediation loop".
   *
   * GATED: only runs for orgs that actually have the compliance product —
   * `hasAccess` (the flag that gates compliance) AND at least one enabled
   * framework. Pentest-only customers are a no-op, so we never create
   * records in a module they can't see. Idempotent across webhook retries
   * via the (testRunId, externalId) unique key; a re-scan is a new run and
   * therefore correctly produces fresh point-in-time findings.
   */
  private async pushFindingsToComplianceRegister(
    organizationId: string,
    providerRunId: string,
  ): Promise<void> {
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { hasAccess: true },
    });
    if (!org?.hasAccess) {
      this.logger.log(
        `[ComplianceLoop] Skipped run=${providerRunId} — org=${organizationId} has no compliance access`,
      );
      return;
    }
    const frameworkCount = await db.frameworkInstance.count({
      where: { organizationId },
    });
    if (frameworkCount === 0) {
      this.logger.log(
        `[ComplianceLoop] Skipped run=${providerRunId} — org=${organizationId} has no enabled frameworks`,
      );
      return;
    }

    const testRun = await db.securityPenetrationTestRun.findUnique({
      where: { providerRunId },
      select: { id: true },
    });
    if (!testRun) {
      this.logger.warn(
        `[ComplianceLoop] No SecurityPenetrationTestRun row for run=${providerRunId} — skipping`,
      );
      return;
    }

    const author = await this.resolveSystemAuthorMember(organizationId);
    if (!author) {
      this.logger.warn(
        `[ComplianceLoop] No author member for org=${organizationId} — skipping`,
      );
      return;
    }

    let findings: PentestFinding[];
    try {
      findings = await this.engineClient.listScanFindings(
        organizationId,
        providerRunId,
      );
    } catch (error) {
      this.logger.error(
        `[ComplianceLoop] Failed to fetch findings from Sentinel for run=${providerRunId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    // Severity → (Finding severity, CAP priority, remediation SLA days).
    // Only CRITICAL/HIGH/MEDIUM enter the register; LOW/INFO stay in the report.
    const SEVERITY_MAP: Record<
      string,
      {
        finding: FindingSeverity;
        priority: CorrectiveActionPriority;
        slaDays: number;
      }
    > = {
      CRITICAL: { finding: 'critical', priority: 'urgent', slaDays: 7 },
      HIGH: { finding: 'high', priority: 'high', slaDays: 30 },
      MEDIUM: { finding: 'medium', priority: 'medium', slaDays: 90 },
    };

    let findingCount = 0;
    let capCount = 0;

    for (const finding of findings) {
      const mapping = SEVERITY_MAP[finding.severity];
      if (!mapping) continue; // LOW / INFO — stay in the report only

      const content = this.buildComplianceFindingContent(finding);
      const dueDate = new Date(
        Date.now() + mapping.slaDays * 24 * 60 * 60 * 1000,
      );

      const findingRow = await db.finding.upsert({
        where: {
          testRunId_pentestFindingExternalId: {
            testRunId: testRun.id,
            pentestFindingExternalId: finding.externalId,
          },
        },
        create: {
          organizationId,
          scope: 'security',
          severity: mapping.finding,
          status: 'open',
          content,
          dueDate,
          testRunId: testRun.id,
          pentestFindingExternalId: finding.externalId,
          createdById: author.id,
        },
        update: {
          severity: mapping.finding,
          content,
        },
        select: { id: true },
      });
      findingCount++;

      // One Corrective Action per finding — don't double-open on re-push.
      const existingCap = await db.correctiveAction.findFirst({
        where: { findingId: findingRow.id },
        select: { id: true },
      });
      if (!existingCap) {
        const remediation =
          typeof finding.remediation === 'string' && finding.remediation.trim()
            ? finding.remediation.trim()
            : 'Review and remediate the vulnerability, then re-run the scan to verify the fix.';
        await db.correctiveAction.create({
          data: {
            organizationId,
            findingId: findingRow.id,
            title: `Remediate: ${finding.title}`.slice(0, 500),
            plannedAction: remediation.slice(0, 5000),
            priority: mapping.priority,
            status: 'open',
            dueDate,
            assigneeId: author.id,
            createdById: author.id,
          },
        });
        capCount++;
      }
    }

    this.logger.log(
      `[ComplianceLoop] run=${providerRunId}: upserted ${findingCount} findings, opened ${capCount} corrective actions`,
    );
  }

  /**
   * Close the remediation loop after a verification retest completes. By the
   * time the completion webhook fires, the engine's own reconciliation has
   * already updated the PARENT run's finding statuses (REMEDIATED when the
   * finding no longer reproduces, CONFIRMED when it does) — so the engine
   * finding status is the verdict source, no webhook payload changes needed.
   *
   * Pass → the compliance Finding closes and its Corrective Action moves to
   * `verified` with the retest run recorded as verification evidence.
   * Fail → the Corrective Action gets a dated "still reproduces" note and
   * keeps its current status.
   *
   * Idempotent across webhook redeliveries: the pass path is guarded by the
   * CAP already being verified/closed, the fail path by the retest run id
   * already appearing in the verification note. Pentest-only orgs (no
   * compliance Finding rows) are a natural no-op.
   */
  private async reconcileRetestOutcome(
    organizationId: string,
    retestProviderRunId: string,
  ): Promise<void> {
    const retestRow = await db.securityPenetrationTestRun.findUnique({
      where: { providerRunId: retestProviderRunId },
      select: {
        id: true,
        retestFindingExternalIds: true,
        parentRun: { select: { id: true, providerRunId: true } },
      },
    });
    if (!retestRow?.parentRun) return;

    const externalIds = Array.isArray(retestRow.retestFindingExternalIds)
      ? retestRow.retestFindingExternalIds.filter(
          (v): v is string => typeof v === 'string',
        )
      : [];
    if (externalIds.length === 0) {
      this.logger.warn(
        `[Retest] run=${retestProviderRunId} has a parent but no retest finding ids — skipping reconciliation`,
      );
      return;
    }

    let parentFindings: PentestFinding[];
    try {
      parentFindings = await this.engineClient.listScanFindings(
        organizationId,
        retestRow.parentRun.providerRunId,
      );
    } catch (error) {
      this.logger.error(
        `[Retest] Failed to fetch parent findings for run=${retestProviderRunId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }
    const byExternalId = new Map(parentFindings.map((f) => [f.externalId, f]));

    // Attribution for the auto-verification — same policy as the compliance
    // loop (org owner, falling back to any active member).
    const author = await this.resolveSystemAuthorMember(organizationId);

    let verifiedCount = 0;
    let stillVulnerableCount = 0;

    for (const externalId of externalIds) {
      const engineFinding = byExternalId.get(externalId);
      if (!engineFinding) {
        this.logger.warn(
          `[Retest] Parent run=${retestRow.parentRun.providerRunId} no longer has finding=${externalId} — skipping`,
        );
        continue;
      }
      const fixVerified = engineFinding.status === 'REMEDIATED';

      const findingRow = await db.finding.findUnique({
        where: {
          testRunId_pentestFindingExternalId: {
            testRunId: retestRow.parentRun.id,
            pentestFindingExternalId: externalId,
          },
        },
        select: { id: true, status: true },
      });
      if (!findingRow) {
        // Pentest-only org, or a LOW/INFO finding that never entered the
        // compliance register. The engine-side status is still updated.
        continue;
      }

      const cap = await db.correctiveAction.findFirst({
        where: { findingId: findingRow.id },
        select: { id: true, status: true, verificationNote: true },
      });
      const now = new Date();
      const dateLabel = now.toISOString().slice(0, 10);

      if (fixVerified) {
        verifiedCount++;
        if (findingRow.status !== 'closed') {
          // closedAt/closedById match the findings-service close convention —
          // the audit dashboard derives resolution-time metrics from closedAt.
          await db.finding.update({
            where: { id: findingRow.id },
            data: {
              status: 'closed',
              closedAt: now,
              ...(author ? { closedById: author.id } : {}),
            },
          });
        }
        if (cap && cap.status !== 'verified' && cap.status !== 'closed') {
          await db.correctiveAction.update({
            where: { id: cap.id },
            data: {
              status: 'verified',
              verifiedAt: now,
              ...(author ? { verifiedById: author.id } : {}),
              verificationNote: `Verified by retest scan ${retestProviderRunId} on ${dateLabel} — the finding no longer reproduces.`,
            },
          });
          if (author) {
            await db.auditLog
              .create({
                data: {
                  organizationId,
                  userId: author.userId,
                  memberId: author.id,
                  entityType: 'corrective_action',
                  entityId: cap.id,
                  description: 'verified this corrective action via a penetration test retest',
                  data: {
                    action: 'verified_by_retest',
                    capId: cap.id,
                    findingId: findingRow.id,
                    retestRunId: retestProviderRunId,
                    parentRunId: retestRow.parentRun.providerRunId,
                    pentestFindingExternalId: externalId,
                  },
                },
              })
              .catch((error) => {
                this.logger.error(
                  `[Retest] Failed to write verification audit log for cap=${cap.id}: ${error instanceof Error ? error.message : String(error)}`,
                );
              });
          }
        }
      } else {
        stillVulnerableCount++;
        if (cap && !cap.verificationNote?.includes(retestProviderRunId)) {
          const failureNote = `Retest scan ${retestProviderRunId} on ${dateLabel}: the finding still reproduces — fix not verified.`;
          await db.correctiveAction.update({
            where: { id: cap.id },
            data: {
              // Truncate keeping the TAIL: the newest entry carries the
              // retest run id that the redelivery-idempotency guard above
              // substring-matches on — slicing from the front would drop it
              // and make every redelivery re-append.
              verificationNote: cap.verificationNote
                ? `${cap.verificationNote}\n${failureNote}`.slice(-5000)
                : failureNote,
            },
          });
          if (author) {
            await db.auditLog
              .create({
                data: {
                  organizationId,
                  userId: author.userId,
                  memberId: author.id,
                  entityType: 'corrective_action',
                  entityId: cap.id,
                  description: 'a penetration test retest found this finding still reproduces',
                  data: {
                    action: 'retest_failed',
                    capId: cap.id,
                    findingId: findingRow.id,
                    retestRunId: retestProviderRunId,
                    parentRunId: retestRow.parentRun.providerRunId,
                    pentestFindingExternalId: externalId,
                  },
                },
              })
              .catch((error) => {
                this.logger.error(
                  `[Retest] Failed to write retest-failed audit log for cap=${cap.id}: ${error instanceof Error ? error.message : String(error)}`,
                );
              });
          }
        }
      }
    }

    this.logger.log(
      `[Retest] run=${retestProviderRunId}: ${verifiedCount} verified, ${stillVulnerableCount} still vulnerable (parent=${retestRow.parentRun.providerRunId})`,
    );
  }

  /**
   * Member to attribute auto-created compliance records to — the org owner,
   * falling back to any active member. Null only for a malformed org with
   * no members.
   */
  private async resolveSystemAuthorMember(
    organizationId: string,
  ): Promise<{ id: string; userId: string } | null> {
    const owner = await db.member.findFirst({
      where: {
        organizationId,
        role: { contains: 'owner' },
        deactivated: false,
      },
      select: { id: true, userId: true },
      orderBy: { createdAt: 'asc' },
    });
    if (owner) return owner;
    return db.member.findFirst({
      where: { organizationId, deactivated: false },
      select: { id: true, userId: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Render a Sentinel finding into the Finding.content body (≤5000 chars). */
  private buildComplianceFindingContent(finding: PentestFinding): string {
    const lines: string[] = [`[${finding.agent}] ${finding.title}`, ''];
    if (finding.description) lines.push(finding.description);
    const meta: string[] = [];
    if (typeof finding.cvssScore === 'number') meta.push(`CVSS ${finding.cvssScore}`);
    if (typeof finding.cweId === 'number') meta.push(`CWE-${finding.cweId}`);
    if (finding.affectedAssets.length > 0) {
      meta.push(`Affected: ${finding.affectedAssets.slice(0, 10).join(', ')}`);
    }
    if (meta.length > 0) {
      lines.push('', meta.join(' · '));
    }
    lines.push('', 'Source: Matproof Sentinel penetration test.');
    return lines.join('\n').slice(0, 5000);
  }

  /**
   * Post each CRITICAL/HIGH finding from a completed scan as a GitHub Issue
   * on the same repo that was scanned. Triggered fire-and-forget by the
   * webhook handler when the scan opted in.
   *
   * Filters: only CRITICAL + HIGH are noisy enough to be worth tracking as
   * tickets. INFO/LOW/MEDIUM stay in the report. Each issue carries labels
   * ['matproof', 'pentest', '<severity-lower>'] for easy filtering. Body
   * format matches our markdown finding template so engineers can drop the
   * issue straight into their backlog.
   */
  async pushFindingsToGithubIssues(
    organizationId: string,
    providerRunId: string,
    repoUrl: string,
  ): Promise<void> {
    const match = repoUrl.match(/github\.com[/:]([^/]+)\/([^/.]+?)(?:\.git)?\/?$/);
    if (!match) {
      this.logger.warn(`[GH Issues] repoUrl ${repoUrl} is not a valid GitHub repo URL`);
      return;
    }
    const owner = match[1];
    const repo = match[2];

    const token = await this.getGithubTokenForOrg(organizationId);
    if (!token) {
      this.logger.warn(
        `[GH Issues] No GitHub token available for org=${organizationId} — skipping issue creation`,
      );
      return;
    }

    let findings: PentestFinding[] = [];
    try {
      findings = await this.engineClient.listScanFindings(organizationId, providerRunId);
    } catch (error) {
      this.logger.error(
        `[GH Issues] Failed to fetch findings for run=${providerRunId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    const alerting = findings.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH');
    if (alerting.length === 0) {
      this.logger.log(
        `[GH Issues] No CRITICAL/HIGH findings to push for run=${providerRunId} (${findings.length} total).`,
      );
      return;
    }

    let created = 0;
    let failed = 0;
    for (const f of alerting) {
      const body = this.buildGithubIssueBody(f, providerRunId);
      try {
        const resp = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
          },
          body: JSON.stringify({
            title: `[${f.severity}] ${f.title}`,
            body,
            labels: ['matproof', 'pentest', f.severity.toLowerCase()],
          }),
        });
        if (resp.ok) {
          created += 1;
        } else {
          failed += 1;
          this.logger.warn(
            `[GH Issues] Issue create returned ${resp.status} for finding ${f.externalId}: ${(await resp.text()).slice(0, 200)}`,
          );
        }
      } catch (error) {
        failed += 1;
        this.logger.warn(
          `[GH Issues] Issue create threw for finding ${f.externalId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    this.logger.log(
      `[GH Issues] org=${organizationId} run=${providerRunId} repo=${owner}/${repo} — created ${created}, failed ${failed} (of ${alerting.length} CRITICAL/HIGH).`,
    );
  }

  private buildGithubIssueBody(finding: PentestFinding, providerRunId: string): string {
    const lines: string[] = [];
    lines.push(`**Severity:** ${finding.severity}`);
    if (finding.cvssScore) lines.push(`**CVSS:** ${finding.cvssScore}`);
    if (finding.cweId) lines.push(`**CWE:** [CWE-${finding.cweId}](https://cwe.mitre.org/data/definitions/${finding.cweId}.html)`);
    lines.push(`**Discovered by:** Matproof Sentinel · agent \`${finding.agent}\` · scan \`${providerRunId}\``);
    lines.push('');
    if (finding.affectedAssets && finding.affectedAssets.length > 0) {
      lines.push(`**Affected assets:**`);
      for (const a of finding.affectedAssets) lines.push(`- \`${a}\``);
      lines.push('');
    }
    lines.push(`## Description`);
    lines.push(finding.description);
    if (finding.stepsToReproduce && finding.stepsToReproduce.length > 0) {
      lines.push('');
      lines.push(`## Steps to reproduce`);
      for (let i = 0; i < finding.stepsToReproduce.length; i += 1) {
        lines.push(`${i + 1}. ${finding.stepsToReproduce[i]}`);
      }
    }
    if (finding.remediation) {
      lines.push('');
      lines.push(`## Remediation`);
      const rem = finding.remediation as { shortTerm?: string; longTerm?: string; effort?: string };
      if (rem.shortTerm) lines.push(`**Short term:** ${rem.shortTerm}`);
      if (rem.longTerm) lines.push(`**Long term:** ${rem.longTerm}`);
      if (rem.effort) lines.push(`**Effort:** ${rem.effort}`);
    }
    lines.push('');
    lines.push(`---`);
    lines.push(`Auto-created by Matproof. Finding id: \`${finding.externalId}\`. To stop receiving GitHub Issues for future scans, uncheck "Push findings to GitHub" when creating a scan.`);
    return lines.join('\n');
  }

  /**
   * Connect GitHub via a Personal Access Token (PAT) — bypasses our OAuth App
   * for users whose org has a third-party OAuth app restriction (caught us on
   * 2026-05-15 when Brice / Hamilton Classic Apps connected but saw 0 repos).
   * The PAT is stored in the same encrypted credential vault used by the OAuth
   * flow, so downstream code (listGithubRepos, source-code agent) is unchanged.
   */
  async connectGithubViaPat(
    organizationId: string,
    token: string,
  ): Promise<{ ok: true; login: string; repoCount: number } | { ok: false; error: string }> {
    const trimmed = token.trim();
    if (trimmed.length < 10) {
      return { ok: false, error: 'Token looks too short to be a valid GitHub PAT.' };
    }

    let userResp: Response;
    try {
      userResp = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${trimmed}`, Accept: 'application/vnd.github+json' },
      });
    } catch (err) {
      return { ok: false, error: `Could not reach GitHub: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (!userResp.ok) {
      const detail = await userResp.text().catch(() => '');
      return {
        ok: false,
        error: `GitHub rejected the token (HTTP ${userResp.status}). ${detail.slice(0, 200)}`,
      };
    }
    const user = (await userResp.json()) as { login?: string };
    if (!user.login) {
      return { ok: false, error: 'GitHub returned a valid response but no user.login — token may be malformed.' };
    }

    const reposResp = await fetch(
      'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member',
      { headers: { Authorization: `Bearer ${trimmed}`, Accept: 'application/vnd.github+json' } },
    );
    const repoCount = reposResp.ok ? ((await reposResp.json()) as unknown[]).length : 0;

    const provider = await db.integrationProvider.findUnique({
      where: { slug: 'github' },
      select: { id: true },
    });
    if (!provider) {
      return { ok: false, error: 'GitHub integration provider is not registered on this matproof install.' };
    }

    let connection = await db.integrationConnection.findFirst({
      where: { providerId: provider.id, organizationId },
      select: { id: true },
    });

    if (!connection) {
      connection = await db.integrationConnection.create({
        data: {
          providerId: provider.id,
          organizationId,
          authStrategy: 'api_key',
          status: 'pending',
          metadata: { source: 'personal_access_token', login: user.login },
        },
        select: { id: true },
      });
    } else {
      await db.integrationConnection.update({
        where: { id: connection.id },
        data: {
          authStrategy: 'api_key',
          metadata: { source: 'personal_access_token', login: user.login },
          errorMessage: null,
        },
      });
    }

    await this.credentialVaultService.storeApiKeyCredentials(connection.id, {
      access_token: trimmed,
      token_type: 'personal_access_token',
      scope: 'pat',
    });

    return { ok: true, login: user.login, repoCount };
  }

  private async getGithubTokenForOrg(organizationId: string): Promise<string | null> {
    try {
      const provider = await db.integrationProvider.findUnique({
        where: { slug: 'github' },
        select: { id: true },
      });

      if (!provider) {
        return null;
      }

      const connection = await db.integrationConnection.findFirst({
        where: {
          providerId: provider.id,
          organizationId,
          status: 'active',
        },
        select: { id: true, authStrategy: true, metadata: true },
      });

      if (!connection) {
        return null;
      }

      // GitHub App path: installation token, dynamically minted via JWT.
      // Works regardless of GitHub org third-party app policy, which is why
      // it's the preferred surface for any newly-onboarded customer.
      if (connection.authStrategy === 'github_app') {
        const meta = connection.metadata as { installationId?: number } | null;
        const installationId = meta?.installationId;
        if (typeof installationId !== 'number') {
          this.logger.warn(
            `GitHub App connection ${connection.id} for org=${organizationId} has no installationId in metadata`,
          );
          return null;
        }
        const { getInstallationToken } = await import('./github-app-auth.js' as './github-app-auth');
        try {
          return await getInstallationToken(installationId);
        } catch (err) {
          this.logger.warn(
            `getInstallationToken failed for org=${organizationId}, installation=${installationId}`,
            err instanceof Error ? err.message : String(err),
          );
          return null;
        }
      }

      // OAuth / PAT path: token persisted in the credential vault.
      const credentials = await this.credentialVaultService.getDecryptedCredentials(
        connection.id,
      );

      const token = credentials?.access_token;
      return typeof token === 'string' && token.length > 0 ? token : null;
    } catch (error) {
      this.logger.warn(
        `Could not retrieve GitHub token for org=${organizationId}`,
        error instanceof Error ? error.message : String(error),
      );
      return null;
    }
  }

  /**
   * Returns the connection's auth strategy if one exists for this org —
   * lets callers like listGithubRepos pick the right GitHub API endpoint
   * (installation path vs user path return different JSON shapes).
   */
  private async getGithubAuthStrategy(organizationId: string): Promise<'github_app' | 'oauth2' | 'api_key' | null> {
    const provider = await db.integrationProvider.findUnique({
      where: { slug: 'github' },
      select: { id: true },
    });
    if (!provider) return null;
    const conn = await db.integrationConnection.findFirst({
      where: { providerId: provider.id, organizationId, status: 'active' },
      select: { authStrategy: true },
    });
    return (conn?.authStrategy as 'github_app' | 'oauth2' | 'api_key' | undefined) ?? null;
  }

  private trimTrailingSlashes(value: string): string {
    let end = value.length;
    while (end > 1 && value.charCodeAt(end - 1) === 47) {
      end -= 1;
    }

    return value.slice(0, end);
  }

  private mapEngineRunToSecurityPenetrationTest(
    report: PentestRun | CreatePentestRun,
  ): SecurityPenetrationTest {
    const failedReason = report.error ?? null;

    return {
      ...(report as SecurityPenetrationTest),
      failedReason,
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private normalizeWebhookPath(path: string): string {
    const normalizedPath = this.trimTrailingSlashes(path);
    if (normalizedPath.endsWith(this.canonicalWebhookPath)) {
      return normalizedPath;
    }

    const legacySuffixes = [
      '/security-penetration-tests/webhook',
      '/api/security/penetration-tests/webhook',
    ] as const;

    for (const suffix of legacySuffixes) {
      if (normalizedPath.endsWith(suffix)) {
        const basePath = normalizedPath.slice(0, normalizedPath.length - suffix.length);
        return basePath
          ? `${basePath}${this.canonicalWebhookPath}`
          : this.canonicalWebhookPath;
      }
    }

    if (normalizedPath === '/') {
      return this.canonicalWebhookPath;
    }

    return `${normalizedPath}${this.canonicalWebhookPath}`;
  }

  private isWebhookPath(path: string): boolean {
    return path.endsWith(this.canonicalWebhookPath);
  }

  private resolveWebhookUrl(
    providedUrl?: string,
  ): string | undefined {
    const baseUrl = providedUrl?.trim() || this.defaultWebhookBase;
    if (!baseUrl) {
      return undefined;
    }

    let webhookUrl: URL;
    try {
      webhookUrl = new URL(baseUrl);
    } catch {
      throw new BadRequestException('webhookUrl must be a valid absolute URL');
    }
    webhookUrl.pathname = this.normalizeWebhookPath(webhookUrl.pathname);
    webhookUrl.searchParams.delete('webhookToken');

    return webhookUrl.toString();
  }

  private extractStringField(
    payload: unknown,
    key: string,
  ): string | undefined {
    if (!this.isRecord(payload)) {
      return undefined;
    }

    const value = payload[key];
    return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
  }

  private extractNumberField(
    payload: unknown,
    key: string,
  ): number | undefined {
    if (!this.isRecord(payload)) {
      return undefined;
    }

    const value = payload[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  private extractCompletedWebhookPayload(
    payload: unknown,
  ): PentestCompletedWebhookPayload | null {
    if (!this.isRecord(payload)) {
      return null;
    }

    const reportId = this.extractStringField(payload, 'runId');
    const reportValue = payload.report;
    const isReportRecord = this.isRecord(reportValue);

    if (!reportId || !isReportRecord) {
      return null;
    }

    const reportRecord = reportValue as Record<string, unknown>;
    const markdown = this.extractStringField(reportRecord, 'markdown');
    const costUsd = this.extractNumberField(reportRecord, 'costUsd');
    const durationMs = this.extractNumberField(reportRecord, 'durationMs');
    const agentCount = this.extractNumberField(reportRecord, 'agentCount');

    if (
      !markdown ||
      costUsd === undefined ||
      durationMs === undefined ||
      agentCount === undefined ||
      !Number.isInteger(agentCount)
    ) {
      return null;
    }

    return {
      runId: reportId,
      report: {
        markdown,
        costUsd,
        durationMs,
        agentCount,
      },
    };
  }

  private extractFailedWebhookPayload(
    payload: unknown,
  ): PentestFailedWebhookPayload | null {
    if (!this.isRecord(payload)) {
      return null;
    }

    const reportId = this.extractStringField(payload, 'runId');
    const error = this.extractStringField(payload, 'error');
    const failedAt = this.extractStringField(payload, 'failedAt');

    if (!reportId || !error || !failedAt) {
      return null;
    }

    return {
      runId: reportId,
      error,
      failedAt,
    };
  }

  private hashValue(input: string): string {
    return createHash('sha256').update(input).digest('hex');
  }

  private hashesEqual(a: string, b: string): boolean {
    const aBuffer = Buffer.from(a, 'hex');
    const bBuffer = Buffer.from(b, 'hex');

    if (aBuffer.length !== bBuffer.length) {
      return false;
    }

    return timingSafeEqual(aBuffer, bBuffer);
  }

  private webhookHandshakeSecretName(reportId: string): string {
    return `security_penetration_test_webhook_${reportId}`;
  }

  private async persistRunOwnership(
    organizationId: string,
    reportId: string,
    retestLinkage?: { parentRunId: string; retestFindingExternalIds: string[] },
    scenarioMeta?: { runKind: 'scenario'; scenarioTemplateId: string },
  ): Promise<void> {
    const linkage = retestLinkage
      ? {
          parentRunId: retestLinkage.parentRunId,
          retestFindingExternalIds: retestLinkage.retestFindingExternalIds,
        }
      : {};
    const scenario = scenarioMeta
      ? { runKind: scenarioMeta.runKind, scenarioTemplateId: scenarioMeta.scenarioTemplateId }
      : {};
    await db.securityPenetrationTestRun.upsert({
      where: {
        providerRunId: reportId,
      },
      create: {
        organizationId,
        providerRunId: reportId,
        ...linkage,
        ...scenario,
      },
      update: {
        organizationId,
        ...linkage,
        ...scenario,
      },
    });
  }

  private async persistRunOwnershipWithRetry(
    organizationId: string,
    reportId: string,
    retestLinkage?: { parentRunId: string; retestFindingExternalIds: string[] },
    scenarioMeta?: { runKind: 'scenario'; scenarioTemplateId: string },
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        await this.persistRunOwnership(organizationId, reportId, retestLinkage, scenarioMeta);
        return true;
      } catch (error) {
        this.logger.error(
          `Unable to persist ownership marker for report ${reportId} (attempt ${attempt}/3)`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }

    return false;
  }

  private async assertRunOwnership(
    organizationId: string,
    reportId: string,
  ): Promise<void> {
    const ownerOrganizationId = await this.resolveOrganizationForRun(
      reportId,
      new HttpException(
        { error: 'Report not found' },
        HttpStatus.NOT_FOUND,
      ),
    );

    if (ownerOrganizationId !== organizationId) {
      throw new HttpException(
        { error: 'Report not found' },
        HttpStatus.NOT_FOUND,
      );
    }
  }

  private async resolveOrganizationForRun(
    reportId: string,
    notFoundError: Error = new ForbiddenException('Run ownership mapping not found'),
  ): Promise<string> {
    const marker = await db.securityPenetrationTestRun.findUnique({
      where: {
        providerRunId: reportId,
      },
      select: {
        organizationId: true,
      },
    });

    if (marker) {
      return marker.organizationId;
    }

    // Fallback: the scan was created by the schedule ticker / CLI / direct
    // Sentinel API and has no marker yet. Look up the tenant id on Sentinel
    // for this reportId. This requires iterating schedules since Sentinel's
    // GET /v1/scans/:id endpoint enforces tenant isolation and we don't know
    // the tenant yet. Simpler path: resolve via the webhook handshake
    // `security_penetration_test_webhook_<reportId>` secret, which stores
    // the org id alongside the token hash.
    const orgId = await this.resolveOrganizationViaWebhookHandshake(reportId);
    if (orgId) {
      await db.securityPenetrationTestRun
        .upsert({
          where: { providerRunId: reportId },
          create: { organizationId: orgId, providerRunId: reportId },
          update: {},
        })
        .catch(() => {});
      return orgId;
    }

    throw notFoundError;
  }

  private async resolveOrganizationViaWebhookHandshake(
    reportId: string,
  ): Promise<string | null> {
    const secret = await db.secret.findFirst({
      where: { name: `security_penetration_test_webhook_${reportId}` },
      select: { organizationId: true },
    });
    return secret?.organizationId ?? null;
  }

  private async listOwnedRunIds(organizationId: string): Promise<Set<string>> {
    const markers = (await db.securityPenetrationTestRun.findMany({
      where: {
        organizationId,
      },
      select: {
        providerRunId: true,
      },
    })) ?? [];

    return new Set(markers.map(({ providerRunId }) => providerRunId));
  }

  private isMatproofWebhookUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      const normalizedPath = this.trimTrailingSlashes(parsed.pathname);
      if (!this.isWebhookPath(normalizedPath)) {
        return false;
      }

      return this.trustedMatproofWebhookHosts().has(parsed.host.toLowerCase());
    } catch {
      return false;
    }
  }

  private trustedMatproofWebhookHosts(): Set<string> {
    const hosts = new Set(this.defaultMatproofWebhookHosts);
    const configuredUrls = [
      process.env.SECURITY_PENETRATION_TESTS_WEBHOOK_URL,
      process.env.BASE_URL,
      process.env.APP_URL,
      process.env.NEXT_PUBLIC_APP_URL,
    ];

    for (const configuredUrl of configuredUrls) {
      const candidate = configuredUrl?.trim();
      if (!candidate) {
        continue;
      }

      try {
        hosts.add(new URL(candidate).host.toLowerCase());
      } catch {
        this.logger.warn(`Ignoring invalid trusted webhook host URL: ${candidate}`);
      }
    }

    return hosts;
  }

  private parseWebhookHandshake(
    rawValue: string,
  ): PersistedWebhookHandshake | null {
    try {
      const parsed = JSON.parse(rawValue) as Record<string, unknown>;
      const tokenHash =
        typeof parsed.tokenHash === 'string' &&
        parsed.tokenHash.trim().length > 0
          ? parsed.tokenHash.trim()
          : undefined;
      const createdAt =
        typeof parsed.createdAt === 'string' &&
        parsed.createdAt.trim().length > 0
          ? parsed.createdAt.trim()
          : undefined;

      if (!tokenHash || !createdAt) {
        return null;
      }

      return {
        tokenHash,
        createdAt,
        ...(typeof parsed.lastEventId === 'string'
          ? { lastEventId: parsed.lastEventId }
          : {}),
        ...(typeof parsed.lastPayloadHash === 'string'
          ? { lastPayloadHash: parsed.lastPayloadHash }
          : {}),
        ...(typeof parsed.lastWebhookAt === 'string'
          ? { lastWebhookAt: parsed.lastWebhookAt }
          : {}),
      };
    } catch {
      return null;
    }
  }

  private async persistWebhookHandshake(
    organizationId: string,
    reportId: string,
    webhookToken: string,
  ): Promise<void> {
    const handshakeState: PersistedWebhookHandshake = {
      tokenHash: this.hashValue(webhookToken),
      createdAt: new Date().toISOString(),
    };

    await db.secret.upsert({
      where: {
        organizationId_name: {
          organizationId,
          name: this.webhookHandshakeSecretName(reportId),
        },
      },
      create: {
        organizationId,
        name: this.webhookHandshakeSecretName(reportId),
        category: 'webhook',
        description: 'Sentinel penetration test webhook handshake',
        value: JSON.stringify(handshakeState),
      },
      update: {
        category: 'webhook',
        description: 'Sentinel penetration test webhook handshake',
        value: JSON.stringify(handshakeState),
        lastUsedAt: null,
      },
    });
  }

  private async persistWebhookHandshakeWithRetry(
    organizationId: string,
    reportId: string,
    webhookToken: string,
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        await this.persistWebhookHandshake(organizationId, reportId, webhookToken);
        return true;
      } catch (error) {
        this.logger.error(
          `Unable to persist webhook handshake for report ${reportId} (attempt ${attempt}/3)`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }

    return false;
  }

  private async verifyAndRecordWebhookHandshake(params: {
    organizationId: string;
    reportId: string;
    payload: Record<string, unknown>;
    webhookToken?: string;
    eventId?: string;
  }): Promise<boolean> {
    const storedHandshake = await db.secret.findUnique({
      where: {
        organizationId_name: {
          organizationId: params.organizationId,
          name: this.webhookHandshakeSecretName(params.reportId),
        },
      },
      select: {
        id: true,
        value: true,
      },
    });

    if (!storedHandshake) {
      throw new ForbiddenException('Webhook handshake not found for report');
    }

    const handshakeState = this.parseWebhookHandshake(storedHandshake.value);
    if (!handshakeState) {
      throw new ForbiddenException('Invalid webhook handshake state');
    }

    if (!params.webhookToken) {
      throw new ForbiddenException('Missing webhook token');
    }

    if (
      !this.hashesEqual(
        this.hashValue(params.webhookToken),
        handshakeState.tokenHash,
      )
    ) {
      throw new ForbiddenException('Invalid webhook token');
    }

    const payloadHash = this.hashValue(JSON.stringify(params.payload));
    const duplicateByEventId =
      Boolean(params.eventId) && handshakeState.lastEventId === params.eventId;
    const duplicateByPayload =
      !params.eventId && handshakeState.lastPayloadHash === payloadHash;
    const duplicate = duplicateByEventId || duplicateByPayload;

    const nextHandshakeState: PersistedWebhookHandshake = {
      ...handshakeState,
      lastPayloadHash: payloadHash,
      lastWebhookAt: new Date().toISOString(),
      ...(params.eventId ? { lastEventId: params.eventId } : {}),
    };

    await db.secret.update({
      where: {
        id: storedHandshake.id,
      },
      data: {
        value: JSON.stringify(nextHandshakeState),
        lastUsedAt: new Date(),
      },
    });

    return duplicate;
  }
}
