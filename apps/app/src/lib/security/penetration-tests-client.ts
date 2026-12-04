export type PentestReportStatus = 'provisioning' | 'cloning' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface PentestProgress {
  status: PentestReportStatus;
  completedAgents: number;
  totalAgents: number;
  elapsedMs: number;
}

/** Which exact deployed commit/branch the engine fingerprinted on the target. */
export interface DeploymentFingerprint {
  commitSha?: string | null;
  branch?: string | null;
  confidence?: string | null;
  method?: string | null;
  commitsBehindHead?: number | null;
  isStale?: boolean | null;
  detectedAt?: string | number | null;
}

export interface PentestRun {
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
  /** Set when the engine pinned the deployed commit/branch. */
  deploymentFingerprint?: DeploymentFingerprint | null;
  /** Read-only flags echoed back (never the credentials themselves). */
  authenticatedTestingConsent?: boolean | null;
  authActiveMode?: boolean | null;
  /** 'pentest' (default) or 'scenario' — a threat-led ATT&CK kill-chain run. */
  runKind?: 'pentest' | 'scenario' | string | null;
}

/** Outcome of a single ATT&CK technique in a scenario run. */
export type ScenarioTechniqueStatus =
  | 'attempted' | 'succeeded' | 'blocked' | 'detected' | 'not_run';

export interface ScenarioTechniqueResult {
  tacticId: string;
  techniqueId: string;
  techniqueName: string;
  status: ScenarioTechniqueStatus;
  evidence?: { tool?: string; outputExcerpt?: string; findingIds?: string[]; notes?: string } | null;
  findingExternalId?: string | null;
  recordedAt?: number;
}

/** ATT&CK kill-chain for a scenario run (definition + results so far). */
export interface ScenarioResultsResponse {
  runKind?: string;
  status?: PentestReportStatus;
  scenario?: {
    templateId?: string;
    name?: string;
    threatActor?: string;
    objective?: string;
    attackTactics: string[];
    attackTechniques: string[];
  } | null;
  results: ScenarioTechniqueResult[];
}

/** Grey-box login credentials. WRITE-ONLY — sent on create, never returned by the API. */
export interface GreyboxAuthConfig {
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
}

export interface PentestCreateRequest {
  targetUrl: string;
  repoUrl?: string;
  githubToken?: string;
  configYaml?: string;
  pipelineTesting?: boolean;
  testMode?: boolean;
  workspace?: string;
  webhookUrl?: string;
  notificationEmail?: string;
  mockCheckout?: boolean;
  /** Multi-target scope: extra URLs to include in recon enumeration. */
  additionalTargets?: string[];
  /** Auto-create GitHub Issues for CRITICAL/HIGH findings on completion. */
  pushFindingsToGithub?: boolean;
  /** Grey-box: explicit consent to run authenticated (logged-in) testing. */
  authenticatedTestingConsent?: boolean;
  /** Grey-box: allow state-changing requests while authenticated (default read-only). */
  authActiveMode?: boolean;
  /** Grey-box login credentials (write-only). Requires authenticatedTestingConsent. */
  auth?: GreyboxAuthConfig;
}

export interface CreatePenetrationTestResponse {
  checkoutMode?: 'mock' | 'stripe';
  id: string;
  status?: PentestReportStatus;
  checkoutUrl?: string;
}

// ─── Validation (Tier 1.4) ──

export type ValidationStatus = 'VALIDATED' | 'UNVERIFIED' | 'FALSE_POSITIVE';

export interface ValidationEvidence {
  method?: string;
  payload?: string | null;
  response?: string | null;
  reasoning?: string;
  recordedAt?: number;
}

export type FindingStatus = 'CONFIRMED' | 'REMEDIATED' | 'RISK_ACCEPTED' | 'FALSE_POSITIVE';

export interface PentestFinding {
  id: string;
  externalId: string;
  scanId: string;
  agent: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  title: string;
  description: string;
  affectedAssets: string[];
  cvssScore: number | null;
  cweId: number | null;
  evidence: unknown;
  stepsToReproduce: string[];
  remediation: unknown;
  references: unknown[];
  status: FindingStatus;
  statusChangedAt: number | null;
  statusChangedNote: string | null;
  validationStatus?: ValidationStatus | null;
  validationEvidence?: ValidationEvidence | null;
  validatedAt?: number | null;
  createdAt: number;
}

// ─── Schedules (Tier 1.5: continuous testing) ──

export type ScheduleCadence = 'hourly' | 'daily' | 'weekly' | 'monthly';

export interface ScanSchedule {
  id: string;
  name: string;
  targetUrl: string;
  repoUrl: string | null;
  testMode: boolean;
  webhookUrl: string | null;
  notificationEmail: string | null;
  cadence: ScheduleCadence;
  enabled: boolean;
  nextRunAt: string;
  lastRunAt: string | null;
  lastScanId: string | null;
  lastRunStatus: string | null;
  lastRunError: string | null;
  runCount: number;
  createdAt: string;
  updatedAt: string;
  // Grey-box flags (never the credentials themselves).
  authenticatedTestingConsent?: boolean;
  hasStoredCredentials?: boolean;
  consentExpired?: boolean;
  consentConfirmedAt?: string | null;
}

export interface CreateScheduleRequest {
  name: string;
  targetUrl: string;
  repoUrl?: string;
  configYaml?: string;
  testMode?: boolean;
  authHeaders?: Record<string, string>;
  webhookUrl?: string;
  notificationEmail?: string;
  cadence: ScheduleCadence;
  enabled?: boolean;
  /** Grey-box (recurring): read-only only. Write-only credentials. */
  authenticatedTestingConsent?: boolean;
  auth?: GreyboxAuthConfig;
}

export interface UpdateScheduleRequest {
  name?: string;
  testMode?: boolean;
  cadence?: ScheduleCadence;
  enabled?: boolean;
  notificationEmail?: string | null;
  webhookUrl?: string | null;
  /** Re-confirm consent / pause. */
  authenticatedTestingConsent?: boolean;
  /** Replace stored credentials, or null to clear them. */
  auth?: GreyboxAuthConfig | null;
}
