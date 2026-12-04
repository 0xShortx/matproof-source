import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import Browserbase from '@browserbasehq/sdk';
import { Stagehand } from '@browserbasehq/stagehand';
import { db, TaskFrequency } from '@matproof/db';
import { z } from 'zod';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { BUCKET_NAME, getSignedUrl, s3Client } from '@/app/s3';
import { renderOverlay } from './screenshot-overlay';
import { isNoPageError, toRunErrorMessage } from './run-error-formatter';
import { classifyBrowserAutomationError } from './browser-automation-errors';
import { deleteBrowserbaseContext } from './browserbase-context-api';
import {
  BrowserCapacityError,
  isConcurrencyLimitError,
  SessionGate,
} from './browser-session-capacity';
import {
  applyStagehandRegion,
  getBrowserAutomationAgentModel,
  getBrowserAutomationModel,
} from './browser-automation-model';

const BROWSER_WIDTH = 1440;
const BROWSER_HEIGHT = 900;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PENDING_CONTEXT_ID = '__PENDING__';

/** Empty strings become null; any actual text is trimmed and kept. */
const normalizeCriteria = (value: string | null | undefined): string | null => {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const isPrismaUniqueConstraintError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  if (!('code' in error)) return false;
  const code = (error as { code?: unknown }).code;
  return code === 'P2002';
};

/**
 * Which browser session a run executes in, and whether it may run at all.
 *
 * Exported as plain functions so the decisions are testable without standing up
 * Browserbase, S3 and a database. BrowserbaseService is a ~1000-line
 * god-object; until it is split (plan-w4-browser-auth-profiles.md), keeping
 * these out here is what stops them drifting untested.
 */
export interface RunProfileLike {
  id: string;
  organizationId: string;
  contextId: string;
  status: string;
  hostname: string;
  blockedReason?: string | null;
}

/** The bound connection is signed in; the org context is not. Prefer it. */
export function resolveRunContextId(
  profile: Pick<RunProfileLike, 'contextId'> | null | undefined,
  orgContextId: string | null | undefined,
): string | null {
  return profile?.contextId ?? orgContextId ?? null;
}

/**
 * A blocked connection must not be driven: the run would burn a browser session
 * to fail the same way, and the customer's actual fix is to reconnect.
 */
export function refuseReasonForProfile(
  profile: RunProfileLike | null | undefined,
): string | null {
  if (!profile) return null;
  if (profile.status !== 'blocked') return null;
  return (
    profile.blockedReason ??
    `The connection to ${profile.hostname} is blocked. Reconnect it to resume this automation.`
  );
}

/**
 * How long a browser session may live, in seconds.
 *
 * Set explicitly rather than inheriting the Browserbase project's
 * `defaultTimeout`, which is 300s. Five minutes is not enough for a person to
 * complete a real sign-in in a remote browser — SSO redirect, an MFA prompt on a
 * phone, a cookie banner — so the session died mid-login and the customer saw the
 * live view go blank with no explanation.
 *
 * It also should not depend on a dashboard field: an interactive flow breaking
 * because someone changed a project setting, or created a new project with the
 * default, is not a failure anyone would look for. Verified 2026-07-30 that the
 * project default really was governing this — session createdAt 11:20:36,
 * expiresAt 11:25:36, exactly 300s.
 */
const INTERACTIVE_SESSION_TIMEOUT_SECONDS = 900;

@Injectable()
export class BrowserbaseService {
  private readonly logger = new Logger(BrowserbaseService.name);

  /**
   * One session-create at a time per process. Instance state, so it is shared by
   * every caller of this (singleton) service — but NOT across API replicas or
   * Trigger.dev workers. It removes the self-inflicted races; it is not a
   * distributed lock.
   */
  private readonly sessionGate = new SessionGate();

  private get s3Client(): S3Client {
    if (!s3Client) {
      throw new Error(
        'S3 client not configured — set APP_AWS_ACCESS_KEY_ID, APP_AWS_SECRET_ACCESS_KEY, APP_AWS_REGION, APP_AWS_BUCKET_NAME in apps/api/.env',
      );
    }
    return s3Client;
  }

  private get bucketName(): string {
    if (!BUCKET_NAME) {
      throw new Error(
        'APP_AWS_BUCKET_NAME is not set — configure S3 credentials in apps/api/.env',
      );
    }
    return BUCKET_NAME;
  }

  private getBrowserbase() {
    return new Browserbase({
      apiKey: process.env.BROWSERBASE_API_KEY,
    });
  }

  private getProjectId() {
    return process.env.BROWSERBASE_PROJECT_ID || '';
  }

  /**
   * Region the cloud browser runs in.
   *
   * Left unset, Browserbase picks its own default, which is a US region — so a
   * customer's session, its cookies, and every page it loads would be processed
   * outside the EU. That matters more the moment a session is an authenticated
   * one, and Matproof's whole positioning is EU data handling.
   *
   * Overridable via BROWSERBASE_REGION for the rare vendor that geo-blocks
   * Frankfurt. Note the honest limit: this pins data *residency*, not
   * jurisdiction — Browserbase is a US company and remains a subprocessor
   * either way, so this is not a claim to make on the website.
   */
  private getRegion():
    | 'us-west-2'
    | 'us-east-1'
    | 'eu-central-1'
    | 'ap-southeast-1' {
    const configured = process.env.BROWSERBASE_REGION;
    const allowed = [
      'us-west-2',
      'us-east-1',
      'eu-central-1',
      'ap-southeast-1',
    ] as const;
    type Region = (typeof allowed)[number];

    if (configured && (allowed as readonly string[]).includes(configured)) {
      return configured as Region;
    }
    if (configured) {
      this.logger.warn(
        `Ignoring unknown BROWSERBASE_REGION "${configured}" — falling back to eu-central-1`,
      );
    }
    return 'eu-central-1';
  }

  /**
   * Stagehand sometimes has no active page (or the page gets closed mid-run),
   * which causes errors like: "No Page found for awaitActivePage: no page available".
   * Ensure there's at least one non-closed page available, and create one if needed.
   */
  private async ensureActivePage(stagehand: Stagehand) {
    const MAX_WAIT_MS = 5000;
    const POLL_MS = 250;
    const startedAt = Date.now();

    while (Date.now() - startedAt < MAX_WAIT_MS) {
      // Stagehand's Page type doesn't always expose Playwright's `isClosed()` in typings.
      // We still want to filter out closed pages at runtime when possible.
      const pages = stagehand.context.pages().filter((p) => {
        const maybeIsClosed = (p as { isClosed?: () => boolean }).isClosed;
        return typeof maybeIsClosed === 'function' ? !maybeIsClosed() : true;
      });
      if (pages[0]) return pages[0];
      await delay(POLL_MS);
    }

    // Last resort: create a page (may still fail if the CDP session already died)
    return await stagehand.context.newPage();
  }

  // ===== Organization Context Management =====

  async getOrCreateOrgContext(
    organizationId: string,
  ): Promise<{ contextId: string; isNew: boolean }> {
    // Fast path: already created
    const existing = await db.browserbaseContext.findUnique({
      where: { organizationId },
    });

    if (existing && existing.contextId !== PENDING_CONTEXT_ID) {
      return { contextId: existing.contextId, isNew: false };
    }

    try {
      await db.browserbaseContext.create({
        data: {
          organizationId,
          contextId: PENDING_CONTEXT_ID,
        },
      });

      const bb = this.getBrowserbase();
      const context = await bb.contexts.create({
        projectId: this.getProjectId(),
      });

      await db.browserbaseContext.update({
        where: { organizationId },
        data: { contextId: context.id },
      });

      return { contextId: context.id, isNew: true };
    } catch (error) {
      if (!isPrismaUniqueConstraintError(error)) {
        throw error;
      }
    }

    const MAX_WAIT_MS = 10_000;
    const POLL_MS = 200;
    const startedAt = Date.now();

    while (Date.now() - startedAt < MAX_WAIT_MS) {
      const current = await db.browserbaseContext.findUnique({
        where: { organizationId },
      });

      if (current && current.contextId !== PENDING_CONTEXT_ID) {
        return { contextId: current.contextId, isNew: false };
      }

      if (!current) {
        return await this.getOrCreateOrgContext(organizationId);
      }

      await delay(POLL_MS);
    }

    this.logger.warn(
      `Timed out waiting for Browserbase context creation for org ${organizationId}`,
    );
    throw new Error(
      'Browser context initialization is taking too long. Please retry.',
    );
  }

  async getOrgContext(
    organizationId: string,
  ): Promise<{ contextId: string } | null> {
    const context = await db.browserbaseContext.findUnique({
      where: { organizationId },
    });

    if (!context) return null;
    return { contextId: context.contextId };
  }

  // ===== Session Management =====

  /**
   * Serialised and capacity-classified — see browser-session-capacity.ts. The
   * project's concurrency limit surfaces as a 500 through the SDK, which is
   * indistinguishable from an outage; a customer with several vendors connected
   * hits it routinely.
   */
  async createSessionWithContext(
    contextId: string,
  ): Promise<{ sessionId: string; liveViewUrl: string }> {
    return await this.sessionGate.run(async () => {
      try {
        return await this.createSessionUnsynchronized(contextId);
      } catch (error) {
        if (isConcurrencyLimitError(error)) {
          this.logger.warn(
            `Browserbase concurrency limit reached while creating a session: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
          throw new BrowserCapacityError(
            'All browser slots are busy. Wait for the running automation to ' +
              'finish, or raise the Browserbase project concurrency.',
          );
        }
        throw error;
      }
    });
  }

  private async createSessionUnsynchronized(
    contextId: string,
  ): Promise<{ sessionId: string; liveViewUrl: string }> {
    const bb = this.getBrowserbase();

    const session = await bb.sessions.create({
      projectId: this.getProjectId(),
      region: this.getRegion(),
      browserSettings: {
        context: {
          id: contextId,
          persist: true,
        },
        fingerprint: {
          screen: {
            maxHeight: BROWSER_HEIGHT,
            maxWidth: BROWSER_WIDTH,
            minHeight: BROWSER_HEIGHT,
            minWidth: BROWSER_WIDTH,
          },
        },
        viewport: { width: BROWSER_WIDTH, height: BROWSER_HEIGHT },
      },
      keepAlive: true,
      timeout: INTERACTIVE_SESSION_TIMEOUT_SECONDS,
    });

    const debug = await bb.sessions.debug(session.id);

    return {
      sessionId: session.id,
      liveViewUrl: debug.debuggerFullscreenUrl,
    };
  }

  /**
   * A fresh, empty Browserbase context for one connect attempt.
   *
   * Distinct from getOrCreateOrgContext on purpose. The org-level context is a
   * single cookie jar shared by every vendor, which makes two things impossible:
   * revoking one vendor without logging the customer out of all of them, and
   * holding two identities on the same host at once (one jar can only carry one
   * session per host, so the second sign-in silently invalidates the first while
   * it still reads `verified`).
   *
   * The identity is not known until after the customer signs in, so the context
   * cannot be keyed on it up front — hence one context per attempt, bound to the
   * profile on save.
   *
   * ⚠️ KNOWN GAP: an attempt the customer abandons after signing in leaves an
   * unbound context holding a live vendor session. Not a regression — previously
   * those cookies landed in the SHARED organisation jar, which was never revoked
   * either and polluted every other vendor — but it does need a sweep. Doing it
   * safely needs ownership recorded at creation time (an org-scoped row for the
   * pending context) so a cleanup can delete unbound contexts without an endpoint
   * that would take an arbitrary context id and thereby cross tenants.
   */
  async createConnectContext(
    organizationId: string,
  ): Promise<{ contextId: string }> {
    const bb = this.getBrowserbase();
    const context = await bb.contexts.create({
      projectId: this.getProjectId(),
    });

    // Record ownership immediately. If the customer abandons the connect after
    // signing in, this row is the only thing that makes the leftover context
    // safely deletable — Browserbase contexts carry no organization, so without
    // it a sweep would need to accept an arbitrary context id and could cross
    // tenants. Binding the context to a profile deletes this row.
    await db.pendingBrowserContext.create({
      data: { organizationId, contextId: context.id },
    });

    return { contextId: context.id };
  }

  /**
   * Deletes a context, which is what actually revokes a connection: the cookie
   * jar is the credential, so removing a DB row alone leaves the customer's
   * vendor session live and usable.
   *
   * Uses the REST endpoint directly because the SDK has no delete — it exposes
   * only create/retrieve/update. DELETE /v1/contexts/:id is real and verified
   * (200 before, 204 on delete, 404 after), not a silent no-op.
   */
  async deleteContext(contextId: string): Promise<void> {
    await deleteBrowserbaseContext(contextId);
  }

  async closeSession(sessionId: string): Promise<void> {
    const bb = this.getBrowserbase();
    await bb.sessions.update(sessionId, {
      projectId: this.getProjectId(),
      status: 'REQUEST_RELEASE',
    });
  }

  // ===== Stagehand helpers =====

  private async createStagehand(sessionId: string): Promise<Stagehand> {
    // Must happen before constructing Stagehand: its client resolves the API
    // base URL per request from STAGEHAND_API_URL, and defaults to us-west-2
    // while our sessions run in eu-central-1.
    applyStagehandRegion(this.getRegion());

    const stagehand = new Stagehand({
      env: 'BROWSERBASE',
      apiKey: process.env.BROWSERBASE_API_KEY,
      projectId: this.getProjectId(),
      browserbaseSessionID: sessionId,
      model: {
        modelName: getBrowserAutomationModel(),
        apiKey: process.env.ANTHROPIC_API_KEY,
      },
      verbose: 1,
    });

    await stagehand.init();
    return stagehand;
  }

  private async safeCloseStagehand(stagehand: Stagehand) {
    try {
      await stagehand.close();
    } catch (err) {
      // IMPORTANT: never let cleanup errors override a successful run
      this.logger.warn('Failed to close stagehand (ignored)', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // ===== Browser Actions =====

  async navigateToUrl(
    sessionId: string,
    url: string,
  ): Promise<{ success: boolean; error?: string }> {
    let stagehand: Stagehand | null = null;

    try {
      stagehand = await this.createStagehand(sessionId);
      const page = stagehand.context.pages()[0];
      if (!page) {
        throw new Error('No page found in browser session');
      }

      // Set up virtual authenticator to bypass passkeys via CDP
      await page.sendCDP('WebAuthn.enable');
      await page.sendCDP('WebAuthn.addVirtualAuthenticator', {
        options: {
          protocol: 'ctap2',
          transport: 'internal',
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true,
        },
      });

      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeoutMs: 30000,
      });

      return { success: true };
    } catch (err) {
      this.logger.error('Failed to navigate to URL', err);
      if (stagehand) {
        try {
          await stagehand.close();
        } catch (closeErr) {
          this.logger.warn('Failed to close stagehand after navigation error', {
            closeErr:
              closeErr instanceof Error
                ? closeErr.message
                : 'Unknown close error',
          });
        }
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      };
    }
    // Don't close - user needs to interact via Live View
  }

  async checkLoginStatus(
    sessionId: string,
    url: string,
  ): Promise<{ isLoggedIn: boolean; username?: string }> {
    const stagehand = await this.createStagehand(sessionId);

    try {
      const page = await this.ensureActivePage(stagehand);

      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeoutMs: 30000,
      });
      await delay(1500);

      // Use extract to check login status
      const loginSchema = z.object({
        isLoggedIn: z
          .boolean()
          .describe('Whether the user is currently logged in to this site'),
        username: z.string().optional().describe('The username if logged in'),
      });

      const result = (await stagehand.extract(
        'Check if the user is logged in to this website. Look for a user avatar, profile menu, or account dropdown in the header/navigation. If logged in, extract the username if visible.',
        loginSchema as any,
      )) as { isLoggedIn: boolean; username?: string };

      return {
        isLoggedIn: result.isLoggedIn,
        username: result.username,
      };
    } catch (err) {
      if (isNoPageError(err)) {
        throw new Error(
          'Browser session ended before we could verify login status. Please retry.',
        );
      }
      throw err;
    } finally {
      await this.safeCloseStagehand(stagehand);
    }
  }

  // ===== Browser Automation CRUD =====

  /**
   * Refuses a connection that belongs to another organization.
   *
   * runBrowserAutomation checks this too, but binding is where it should fail:
   * a caller who mistypes an id gets an error now instead of an automation that
   * looks configured and then dies on its first scheduled run. And a caller who
   * did it deliberately never gets the reference stored at all.
   */
  private async assertProfileBelongsToOrg(
    profileId: string | null | undefined,
    organizationId: string,
  ): Promise<void> {
    if (!profileId) return;
    const profile = await db.browserAuthProfile.findFirst({
      where: { id: profileId, organizationId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Connection not found');
    }
  }

  async createBrowserAutomation(
    data: {
      taskId: string;
      name: string;
      description?: string;
      targetUrl: string;
      instruction: string;
      evaluationCriteria?: string;
      scheduleFrequency?: TaskFrequency;
      profileId?: string | null;
    },
    organizationId?: string,
  ) {
    if (organizationId) {
      await this.assertProfileBelongsToOrg(data.profileId, organizationId);
    }
    return db.browserAutomation.create({
      data: {
        taskId: data.taskId,
        profileId: data.profileId ?? null,
        name: data.name,
        description: data.description,
        targetUrl: data.targetUrl,
        instruction: data.instruction,
        evaluationCriteria: normalizeCriteria(data.evaluationCriteria),
        ...(data.scheduleFrequency !== undefined
          ? { scheduleFrequency: data.scheduleFrequency }
          : {}),
        isEnabled: true, // Enable by default so scheduled runs work
      },
    });
  }

  async getBrowserAutomation(automationId: string) {
    return db.browserAutomation.findUnique({
      where: { id: automationId },
      include: {
        runs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });
  }

  async getBrowserAutomationsForTask(taskId: string) {
    return db.browserAutomation.findMany({
      where: { taskId },
      include: {
        runs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateBrowserAutomation(
    automationId: string,
    data: {
      name?: string;
      description?: string;
      targetUrl?: string;
      instruction?: string;
      evaluationCriteria?: string;
      scheduleFrequency?: TaskFrequency;
      isEnabled?: boolean;
      /** null unbinds the connection; undefined leaves it as-is. */
      profileId?: string | null;
    },
    organizationId?: string,
  ) {
    if (organizationId) {
      await this.assertProfileBelongsToOrg(data.profileId, organizationId);
    }
    const { evaluationCriteria, scheduleFrequency, ...rest } = data;
    return db.browserAutomation.update({
      where: { id: automationId },
      data: {
        ...rest,
        ...(evaluationCriteria !== undefined
          ? { evaluationCriteria: normalizeCriteria(evaluationCriteria) }
          : {}),
        ...(scheduleFrequency !== undefined ? { scheduleFrequency } : {}),
      },
    });
  }

  async deleteBrowserAutomation(automationId: string) {
    return db.browserAutomation.delete({
      where: { id: automationId },
    });
  }

  // ===== Browser Automation Execution =====

  /**
   * Start an automation run with a live session that the user can watch
   */
  async startAutomationWithLiveView(
    automationId: string,
    organizationId: string,
  ): Promise<{
    runId: string;
    sessionId: string;
    liveViewUrl: string;
    error?: string;
    needsReauth?: boolean;
  }> {
    const automation = await db.browserAutomation.findUnique({
      where: { id: automationId },
    });

    if (!automation) {
      throw new Error('Automation not found');
    }

    const recentRun = await db.browserAutomationRun.findFirst({
      where: {
        automationId,
        status: 'running',
        startedAt: { gte: new Date(Date.now() - 30_000) },
      },
      select: { id: true },
    });
    if (recentRun) {
      throw new ConflictException(
        'A run for this automation was just started. Please wait a moment before retrying.',
      );
    }

    const context = await this.getOrgContext(organizationId);
    if (!context) {
      return {
        runId: '',
        sessionId: '',
        liveViewUrl: '',
        needsReauth: true,
        error: 'No browser context found. Please connect your browser first.',
      };
    }

    // Create a run record
    const run = await db.browserAutomationRun.create({
      data: {
        automationId,
        status: 'running',
        startedAt: new Date(),
      },
    });

    // Create session with live view
    const { sessionId, liveViewUrl } = await this.createSessionWithContext(
      context.contextId,
    );

    return {
      runId: run.id,
      sessionId,
      liveViewUrl,
    };
  }

  /**
   * Execute an automation on an existing session (for live view runs)
   */
  async executeAutomationOnSession(
    automationId: string,
    runId: string,
    sessionId: string,
    organizationId: string,
  ): Promise<{
    success: boolean;
    screenshotUrl?: string;
    evaluationStatus?: 'pass' | 'fail';
    evaluationReason?: string;
    error?: string;
    needsReauth?: boolean;
  }> {
    const automation = await db.browserAutomation.findUnique({
      where: { id: automationId },
      include: {
        task: {
          select: { title: true, description: true },
        },
      },
    });

    if (!automation) {
      throw new Error('Automation not found');
    }

    const run = await db.browserAutomationRun.findUnique({
      where: { id: runId },
    });

    if (!run) {
      throw new Error('Run not found');
    }

    try {
      const result = await this.executeAutomation(
        sessionId,
        automation.targetUrl,
        automation.instruction,
        {
          title: automation.task.title,
          description: automation.task.description,
          evaluationCriteria: automation.evaluationCriteria,
        },
      );

      if (!result.success) {
        // Store evaluation data even on failure (requirement not met)
        await db.browserAutomationRun.update({
          where: { id: runId },
          data: {
            status: 'failed',
            completedAt: new Date(),
            durationMs: run.startedAt
              ? Date.now() - run.startedAt.getTime()
              : 0,
            error: result.error,
            evaluationStatus: result.evaluationStatus,
            evaluationReason: result.evaluationReason,
          },
        });

        return {
          success: false,
          error: result.error,
          evaluationStatus: result.evaluationStatus,
          evaluationReason: result.evaluationReason,
          needsReauth: result.needsReauth,
        };
      }

      // Upload screenshot to S3
      let screenshotKey: string | undefined;
      let presignedUrl: string | undefined;
      if (result.screenshot) {
        screenshotKey = await this.uploadScreenshot(
          organizationId,
          automationId,
          runId,
          result.screenshot,
        );
        presignedUrl = await this.getPresignedUrl(screenshotKey);
      }

      // Update run as completed. Only persist an evaluation verdict when
      // the caller's automation had criteria configured.
      await db.browserAutomationRun.update({
        where: { id: runId },
        data: {
          status: 'completed',
          completedAt: new Date(),
          durationMs: run.startedAt ? Date.now() - run.startedAt.getTime() : 0,
          screenshotUrl: screenshotKey,
          evaluationStatus: result.evaluationStatus ?? null,
          evaluationReason: result.evaluationReason ?? null,
        },
      });

      return {
        success: true,
        screenshotUrl: presignedUrl,
        evaluationStatus: result.evaluationStatus,
        evaluationReason: result.evaluationReason,
      };
    } catch (err) {
      this.logger.error('Failed to execute automation on session', err);
      const { userFacing, needsReauth } = toRunErrorMessage(err);

      await db.browserAutomationRun.update({
        where: { id: runId },
        data: {
          status: 'failed',
          completedAt: new Date(),
          durationMs: run.startedAt ? Date.now() - run.startedAt.getTime() : 0,
          error: userFacing,
        },
      });

      return {
        success: false,
        error: userFacing,
        needsReauth: needsReauth ? true : undefined,
      };
    }
  }

  async runBrowserAutomation(
    automationId: string,
    organizationId: string,
  ): Promise<{
    runId: string;
    success: boolean;
    screenshotUrl?: string;
    evaluationStatus?: 'pass' | 'fail';
    evaluationReason?: string;
    error?: string;
    needsReauth?: boolean;
  }> {
    // Get the automation with task context
    const automation = await db.browserAutomation.findUnique({
      where: { id: automationId },
      include: {
        task: {
          select: { title: true, description: true },
        },
        profile: true,
      },
    });

    if (!automation) {
      throw new Error('Automation not found');
    }

    // A bound connection is a signed-in session for one vendor; the org context
    // is the shared, unauthenticated browser. Prefer the connection so the run
    // lands on a page behind the login, and fall back to the org context for
    // automations that capture something public.
    const profile = automation.profile;

    if (profile && profile.organizationId !== organizationId) {
      // Belt and braces: the automation is reached via its task, so a profile
      // from another org should be impossible. If it ever happens, refusing is
      // the only safe answer — running would drive another tenant's session.
      throw new Error('Connection does not belong to this organization');
    }

    const refuseReason = refuseReasonForProfile(profile);
    if (refuseReason) {
      return {
        runId: '',
        success: false,
        needsReauth: true,
        error: refuseReason,
      };
    }

    const contextId = resolveRunContextId(
      profile,
      (await this.getOrgContext(organizationId))?.contextId,
    );

    if (!contextId) {
      return {
        runId: '',
        success: false,
        needsReauth: true,
        error: 'No browser context found. Please connect your browser first.',
      };
    }

    // Create a run record
    const run = await db.browserAutomationRun.create({
      data: {
        automationId,
        profileId: profile?.id ?? null,
        status: 'running',
        startedAt: new Date(),
      },
    });

    try {
      // Create a session
      const { sessionId } = await this.createSessionWithContext(contextId);

      try {
        const result = await this.executeAutomation(
          sessionId,
          automation.targetUrl,
          automation.instruction,
          {
            title: automation.task.title,
            description: automation.task.description,
            evaluationCriteria: automation.evaluationCriteria,
          },
        );

        if (!result.success) {
          const classified = classifyBrowserAutomationError(
            result.error,
            result.needsReauth ? 'auth' : 'evaluation',
          );

          // Update run as failed - include evaluation data if requirement not met
          await db.browserAutomationRun.update({
            where: { id: run.id },
            data: {
              status: classified.needsReauth ? 'blocked' : 'failed',
              completedAt: new Date(),
              durationMs: Date.now() - run.startedAt!.getTime(),
              error: result.error,
              evaluationStatus: result.evaluationStatus,
              evaluationReason: result.evaluationReason,
              failureCode: classified.code,
              failureStage: classified.stage,
              blockedReason: classified.blockedReason ?? null,
              // finalUrl stays null until executeAutomation surfaces the page URL —
              // the column exists, the execution layer does not report it yet.
            },
          });

          await this.flagConnectionIfAuthFailed(profile?.id, classified);

          return {
            runId: run.id,
            success: false,
            error: result.error,
            evaluationStatus: result.evaluationStatus,
            evaluationReason: result.evaluationReason,
            needsReauth: result.needsReauth,
          };
        }

        // Upload screenshot to S3 (only taken if evaluation passed)
        let screenshotKey: string | undefined;
        let presignedUrl: string | undefined;
        if (result.screenshot) {
          screenshotKey = await this.uploadScreenshot(
            organizationId,
            automationId,
            run.id,
            result.screenshot,
          );
          presignedUrl = await this.getPresignedUrl(screenshotKey);
        }

        // Update run as completed. Only persist an evaluation verdict when
        // the automation had criteria configured.
        await db.browserAutomationRun.update({
          where: { id: run.id },
          data: {
            status: 'completed',
            completedAt: new Date(),
            durationMs: Date.now() - run.startedAt!.getTime(),
            screenshotUrl: screenshotKey,
            evaluationStatus: result.evaluationStatus ?? null,
            evaluationReason: result.evaluationReason ?? null,
          },
        });

        return {
          runId: run.id,
          success: true,
          screenshotUrl: presignedUrl,
          evaluationStatus: result.evaluationStatus,
          evaluationReason: result.evaluationReason,
        };
      } finally {
        // Always attempt to close the session, but never let cleanup override success
        try {
          await this.closeSession(sessionId);
        } catch (err) {
          this.logger.warn('Failed to close Browserbase session (ignored)', {
            sessionId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    } catch (err) {
      this.logger.error('Failed to run browser automation', err);
      const { userFacing, needsReauth } = toRunErrorMessage(err);

      const classified = classifyBrowserAutomationError(err);

      // Update run as failed
      await db.browserAutomationRun.update({
        where: { id: run.id },
        data: {
          status: classified.needsReauth ? 'blocked' : 'failed',
          completedAt: new Date(),
          durationMs: run.startedAt ? Date.now() - run.startedAt.getTime() : 0,
          error: userFacing,
          failureCode: classified.code,
          failureStage: classified.stage,
          blockedReason: classified.blockedReason ?? null,
        },
      });

      await this.flagConnectionIfAuthFailed(profile?.id, classified);

      return {
        runId: run.id,
        success: false,
        error: userFacing,
        needsReauth: needsReauth ? true : undefined,
      };
    }
  }

  private async executeAutomation(
    sessionId: string,
    targetUrl: string,
    instruction: string,
    taskContext?: {
      title: string;
      description?: string | null;
      evaluationCriteria?: string | null;
    },
  ): Promise<{
    success: boolean;
    screenshot?: string;
    evaluationStatus?: 'pass' | 'fail';
    evaluationReason?: string;
    error?: string;
    needsReauth?: boolean;
  }> {
    const stagehand = await this.createStagehand(sessionId);

    try {
      let page = await this.ensureActivePage(stagehand);

      // Navigate to target URL
      await page.goto(targetUrl, {
        waitUntil: 'domcontentloaded',
        timeoutMs: 30000,
      });
      await delay(1000);

      // Check if we need to authenticate (look for login page indicators)
      const loginSchema = z.object({
        isLoggedIn: z.boolean(),
      });
      const authCheck = (await stagehand.extract(
        'Check if the user is logged in to this website. Look for a user avatar, profile menu, account dropdown, or login/sign-in buttons. Return true if logged in, false if you see login buttons or a login form.',
        loginSchema as any,
      )) as { isLoggedIn: boolean };

      if (!authCheck.isLoggedIn) {
        return {
          success: false,
          needsReauth: true,
          error: 'Session expired. Please re-authenticate in browser settings.',
        };
      }

      // Execute the navigation instruction using Stagehand agent
      const fullInstruction = `${instruction}. After completing all navigation steps, stop and wait.`;

      await stagehand
        .agent({
          cua: true,
          model: {
            modelName: getBrowserAutomationAgentModel(),
            apiKey: process.env.ANTHROPIC_API_KEY,
          },
        })
        .execute({
          instruction: fullInstruction,
          maxSteps: 20,
        });

      // Wait for final page to settle
      await delay(2000);

      // Always take a screenshot at the end (no pass/fail criteria gate)
      page = await this.ensureActivePage(stagehand);
      const sourceUrl = page.url();
      const rawScreenshot = await page.screenshot({
        type: 'jpeg',
        quality: 80,
        fullPage: false,
      });

      let finalBuffer: Buffer = rawScreenshot;
      try {
        finalBuffer = await renderOverlay({
          buffer: rawScreenshot,
          instruction,
          sourceUrl,
          capturedAt: new Date(),
        });
      } catch (overlayErr) {
        this.logger.warn(
          'Screenshot overlay render failed; uploading raw image',
          {
            error:
              overlayErr instanceof Error
                ? overlayErr.message
                : String(overlayErr),
          },
        );
      }

      // Optional evaluation: if the automation was configured with
      // natural-language criteria, ask Stagehand to inspect the page and
      // produce a pass/fail verdict with a short reason.
      let evaluationStatus: 'pass' | 'fail' | undefined;
      let evaluationReason: string | undefined;
      const criteria = taskContext?.evaluationCriteria?.trim();
      if (criteria) {
        try {
          const evalSchema = z.object({
            pass: z.boolean(),
            reason: z.string(),
          });
          const evaluation = (await stagehand.extract(
            `You are an auditor reviewing the current page after an automation has finished navigating. Decide whether the page clearly satisfies this criteria. Only return pass=true if the evidence is unambiguously present and visible. If it is ambiguous, missing, or contradicted, return pass=false. Always provide a short reason (max 220 characters).\n\nCriteria: ${criteria}`,
            evalSchema as any,
          )) as { pass: boolean; reason: string };

          evaluationStatus = evaluation.pass ? 'pass' : 'fail';
          evaluationReason = evaluation.reason;
        } catch (evalErr) {
          this.logger.warn(
            'Evaluation step failed; returning screenshot without verdict',
            {
              error:
                evalErr instanceof Error ? evalErr.message : String(evalErr),
            },
          );
        }
      }

      return {
        success: true,
        screenshot: finalBuffer.toString('base64'),
        evaluationStatus,
        evaluationReason,
      };
    } catch (err) {
      this.logger.error('Failed to execute automation', err);
      const { userFacing, needsReauth } = toRunErrorMessage(err);
      return {
        success: false,
        needsReauth: needsReauth ? true : undefined,
        error: userFacing,
      };
    } finally {
      await this.safeCloseStagehand(stagehand);
    }
  }

  /**
   * Marks a connection as needing reconnection when a run failed on auth.
   *
   * Without this the session lapses invisibly: every scheduled run keeps failing
   * for the same reason and the customer sees a red task with no indication that
   * the fix is to sign in again. Only auth-class failures flip the connection —
   * a page that simply did not contain the evidence says nothing about the
   * session. Best-effort: a failure to record must not mask the run's own error.
   */
  private async flagConnectionIfAuthFailed(
    profileId: string | null | undefined,
    classified: { needsReauth: boolean; userFacing: string },
  ): Promise<void> {
    if (!profileId || !classified.needsReauth) return;

    try {
      await db.browserAuthProfile.update({
        where: { id: profileId },
        data: {
          status: 'needs_reauth',
          lastSignInOutcome: 'session_expired',
          lastSignInDetail: classified.userFacing,
          lastSignInAt: new Date(),
        },
      });
    } catch (err) {
      this.logger.error(
        `Could not flag connection ${profileId} as needing reauth`,
        err,
      );
    }
  }

  private async uploadScreenshot(
    organizationId: string,
    automationId: string,
    runId: string,
    base64Screenshot: string,
  ): Promise<string> {
    const buffer = Buffer.from(base64Screenshot, 'base64');
    const key = `browser-automations/${organizationId}/${automationId}/${runId}.jpg`;

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: buffer,
        ContentType: 'image/jpeg',
      }),
    );

    // Return just the key - we'll generate presigned URLs when viewing
    return key;
  }

  async getPresignedUrl(
    key: string,
    options: { expiresIn?: number; responseContentDisposition?: string } = {},
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ResponseContentDisposition: options.responseContentDisposition,
    });
    return getSignedUrl(this.s3Client, command, {
      expiresIn: options.expiresIn ?? 3600,
    });
  }

  /**
   * Resolve a run's S3 screenshot key to a freshly signed presigned URL,
   * scoped to the caller's organization. Used by the controller's
   * GET runs/:runId/screenshot redirect endpoint so that the "Open full size"
   * UI link never serves an expired URL.
   *
   * When `download` is true, the presigned URL is signed with an
   * attachment Content-Disposition so the browser downloads the image
   * instead of rendering it inline.
   */
  async getScreenshotRedirectUrl(input: {
    runId: string;
    organizationId: string;
    download?: boolean;
  }): Promise<string> {
    const { runId, organizationId, download } = input;

    const run = await db.browserAutomationRun.findUnique({
      where: { id: runId },
      include: { automation: { include: { task: true } } },
    });

    if (!run || !run.screenshotUrl) {
      throw new NotFoundException('Screenshot not found');
    }

    if (run.automation.task.organizationId !== organizationId) {
      throw new NotFoundException('Screenshot not found');
    }

    const responseContentDisposition = download
      ? `attachment; filename="screenshot-${runId}.jpg"`
      : undefined;

    return this.getPresignedUrl(run.screenshotUrl, {
      responseContentDisposition,
    });
  }

  async getRunWithPresignedUrl(runId: string) {
    const run = await db.browserAutomationRun.findUnique({
      where: { id: runId },
    });

    if (!run) return null;

    if (run.screenshotUrl) {
      const presignedUrl = await this.getPresignedUrl(run.screenshotUrl);
      return { ...run, screenshotUrl: presignedUrl };
    }

    return run;
  }

  async getAutomationsWithPresignedUrls(taskId: string) {
    const automations = await this.getBrowserAutomationsForTask(taskId);

    return Promise.all(
      automations.map(async (automation) => {
        const runs = (automation as any).runs ?? [];
        const runsWithUrls = await Promise.all(
          runs.map(async (run: any) => {
            if (run.screenshotUrl) {
              const presignedUrl = await this.getPresignedUrl(
                run.screenshotUrl,
              );
              return { ...run, screenshotUrl: presignedUrl };
            }
            return run;
          }),
        );
        return { ...automation, runs: runsWithUrls };
      }),
    );
  }

  // ===== Run History =====

  async getAutomationRuns(automationId: string, limit = 20) {
    return db.browserAutomationRun.findMany({
      where: { automationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async getAutomationRun(runId: string) {
    return db.browserAutomationRun.findUnique({
      where: { id: runId },
    });
  }
}
