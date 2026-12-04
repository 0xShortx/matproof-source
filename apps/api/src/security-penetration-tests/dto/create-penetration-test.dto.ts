import {
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** How we confirm a grey-box login succeeded. */
export class AuthSuccessCheckDto {
  @IsOptional() @IsString() urlIncludes?: string;
  @IsOptional() @IsString() selector?: string;
  @IsOptional() @IsString() cookieName?: string;
}

/** A second identity for IDOR / BOLA / privilege-escalation testing. */
export class AuthSecondaryAccountDto {
  @IsString() username!: string;
  @IsString() password!: string;
  @IsOptional() @IsString() totpSecret?: string;
}

/** Grey-box login credentials. Write-only: sent to the engine, never echoed back. */
export class AuthConfigDto {
  @IsIn(['form', 'basic', 'api-login'])
  type!: 'form' | 'basic' | 'api-login';

  @IsOptional() @IsUrl({ require_tld: false }) loginUrl?: string;
  @IsOptional() @IsString() usernameField?: string;
  @IsOptional() @IsString() passwordField?: string;
  @IsString() username!: string;
  @IsString() password!: string;
  @IsOptional() @IsString() totpSecret?: string;
  @IsOptional() @IsString() originHeader?: string;
  @IsOptional() @IsString() cfAccessClientId?: string;
  @IsOptional() @IsString() cfAccessClientSecret?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AuthSuccessCheckDto)
  successCheck?: AuthSuccessCheckDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AuthSecondaryAccountDto)
  secondaryAccount?: AuthSecondaryAccountDto;
}

export class CreatePenetrationTestDto {
  @ApiProperty({
    description: 'Target URL for the penetration test scan',
    example: 'https://app.example.com',
  })
  @IsUrl()
  targetUrl!: string;

  @ApiProperty({
    description: 'Repository URL containing the target application code',
    example: 'https://github.com/org/repo',
    required: false,
  })
  @IsOptional()
  @IsUrl()
  repoUrl?: string;

  @ApiPropertyOptional({
    description: 'GitHub token used for cloning private repositories',
    required: false,
  })
  @IsOptional()
  @IsString()
  githubToken?: string;

  @ApiPropertyOptional({
    description: 'Optional YAML configuration for the pentest run',
    required: false,
  })
  @IsOptional()
  @IsString()
  configYaml?: string;

  @ApiPropertyOptional({
    description: 'Whether to enable pipeline testing mode',
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  pipelineTesting?: boolean;

  @ApiPropertyOptional({
    description: 'Workspace identifier used by the pentest engine',
    required: false,
  })
  @IsOptional()
  @IsString()
  workspace?: string;

  @ApiPropertyOptional({
    description: 'Optional webhook URL to notify when report generation completes',
    required: false,
  })
  @IsOptional()
  @IsUrl()
  webhookUrl?: string;

  @ApiPropertyOptional({
    description: 'Whether to run the pentest in simulation mode',
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  testMode?: boolean;

  @ApiPropertyOptional({
    description:
      'Authenticated-scan headers — header name → value. Sent on every probe ' +
      'so agents can test post-login surface (IDOR, privesc, mass assignment).',
    example: { Cookie: 'session=abc123', Authorization: 'Bearer eyJ...' },
    required: false,
  })
  @IsOptional()
  @IsObject()
  authHeaders?: Record<string, string>;

  @ApiPropertyOptional({
    description: 'When this scan is a re-test, the previous scan id.',
    required: false,
  })
  @IsOptional()
  @IsString()
  parentScanId?: string;

  @ApiPropertyOptional({
    description: 'Focus the re-test on these specific finding external_ids.',
    required: false,
  })
  @IsOptional()
  @IsArray()
  retestFindings?: string[];

  @ApiPropertyOptional({
    description:
      'Multi-target scope — extra URLs included in recon enumeration in ' +
      'addition to targetUrl. Useful when a single domain hosts multiple ' +
      'apps (qa1, qa2, qa3, ...) and the customer wants them all covered.',
    example: ['https://qa.example.com', 'https://dev.example.com'],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  additionalTargets?: string[];

  @ApiPropertyOptional({
    description:
      'When true, the webhook handler creates a GitHub Issue for each ' +
      'CRITICAL/HIGH finding once the scan finishes. Requires the GitHub ' +
      'App to be installed on the repo selected via repoUrl.',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  pushFindingsToGithub?: boolean;

  @ApiPropertyOptional({
    description:
      'Grey-box: the customer explicitly authorises authenticated (logged-in) ' +
      'testing. Required before any login credentials are accepted.',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  authenticatedTestingConsent?: boolean;

  @ApiPropertyOptional({
    description:
      'Grey-box: allow state-changing requests while authenticated. Default false ' +
      '(read-only — destructive/mutating requests are blocked).',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  authActiveMode?: boolean;

  @ApiPropertyOptional({
    description:
      'Grey-box login credentials. Encrypted at rest by the engine, used only ' +
      'during the scan, deleted on completion. Write-only — never returned by the API. ' +
      'Requires authenticatedTestingConsent=true.',
    required: false,
    type: AuthConfigDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AuthConfigDto)
  auth?: AuthConfigDto;
}

/**
 * Body for launching a catalog scenario. The scenario definition (threat actor,
 * objective, ATT&CK tactics/techniques) comes from the ScenarioTemplate resolved
 * server-side by the templateId path param — the caller only supplies the target
 * + optional grey-box / test settings (same shape as a normal pentest launch).
 */
export class RunScenarioDto {
  @ApiProperty({
    description: 'Target URL the scenario kill-chain runs against',
    example: 'https://app.example.com',
  })
  @IsUrl()
  targetUrl!: string;

  @ApiPropertyOptional({ description: 'Run in quick test mode', required: false })
  @IsOptional()
  @IsBoolean()
  testMode?: boolean;

  @ApiPropertyOptional({
    description: 'Extra in-scope URLs included in recon enumeration',
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  additionalTargets?: string[];

  @ApiPropertyOptional({
    description: 'Authenticated-scan headers — header name → value.',
    required: false,
  })
  @IsOptional()
  @IsObject()
  authHeaders?: Record<string, string>;

  @ApiPropertyOptional({
    description: 'Grey-box: the customer explicitly authorises authenticated testing.',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  authenticatedTestingConsent?: boolean;

  @ApiPropertyOptional({
    description: 'Grey-box: allow state-changing requests while authenticated (default read-only).',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  authActiveMode?: boolean;

  @ApiPropertyOptional({
    description: 'Grey-box login credentials (write-only). Requires authenticatedTestingConsent=true.',
    required: false,
    type: AuthConfigDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AuthConfigDto)
  auth?: AuthConfigDto;
}

/**
 * Body for the remediation-verification ("Verify fix") endpoints. The retest
 * inherits target/repo from the parent run; the only caller input is optional
 * grey-box credentials, because the parent scan's credentials were deleted on
 * completion (by design) and authenticated findings can't re-login without
 * them. Retests are always read-only — there is no active-mode option here.
 */
export class VerifyFindingFixDto {
  @ApiPropertyOptional({
    description:
      'Grey-box login credentials for re-testing an authenticated finding. ' +
      'Write-only, encrypted at rest by the engine, deleted on completion. ' +
      'Omit for findings discovered unauthenticated.',
    required: false,
    type: AuthConfigDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AuthConfigDto)
  auth?: AuthConfigDto;
}
