import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { IsSafeUrl } from '../validators/url-safety.validator';

/**
 * Phase 1 is session-only, so there is deliberately no password, TOTP or
 * "extra fields" property anywhere in these DTOs. If one ever appears, it must
 * arrive together with a credential-custody decision AND coverage in the audit
 * interceptor's redaction — see SENSITIVE_KEY_PATTERN in audit-log.constants.
 */
export class UpsertBrowserAuthProfileDto {
  @ApiProperty({
    description:
      'Any URL on the vendor the connection is for; the hostname is derived from it.',
    example: 'https://console.aws.amazon.com/iam',
  })
  @IsString()
  @IsNotEmpty()
  @IsSafeUrl({ message: 'The provided URL is not allowed.' })
  url: string;

  @ApiProperty({
    description:
      'Browserbase context holding the signed-in cookie jar for this identity.',
  })
  @IsString()
  @IsNotEmpty()
  contextId: string;

  @ApiPropertyOptional({
    description:
      'The username/email signed in as. Omitted for SSO handoffs that never reveal one.',
  })
  @IsOptional()
  @IsString()
  loginIdentity?: string;

  @ApiPropertyOptional({
    description: 'Label shown in the UI. Defaults to the hostname.',
  })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({
    description:
      'The vendor’s own label for its identifier field, e.g. "IAM username".',
  })
  @IsOptional()
  @IsString()
  identifierLabel?: string;
}

export class RecordSignInOutcomeDto {
  @ApiProperty({
    description: 'Stable machine code for the attempt.',
    example: 'logged_in',
  })
  @IsString()
  @IsNotEmpty()
  outcome: string;

  @ApiPropertyOptional({ description: 'Human-readable detail for support.' })
  @IsOptional()
  @IsString()
  detail?: string;

  @ApiPropertyOptional({ description: 'URL the auth check ran against.' })
  @IsOptional()
  @IsString()
  @IsSafeUrl({ message: 'The provided URL is not allowed.' })
  authCheckUrl?: string;
}

export class BrowserAuthProfileResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() hostname: string;
  @ApiProperty() loginIdentity: string;
  @ApiProperty() displayName: string;
  @ApiPropertyOptional() identifierLabel?: string | null;
  @ApiProperty({ enum: ['unverified', 'verified', 'needs_reauth', 'blocked'] })
  status: string;
  @ApiPropertyOptional() lastVerifiedAt?: Date | null;
  @ApiPropertyOptional() lastSignInOutcome?: string | null;
  @ApiPropertyOptional() lastSignInDetail?: string | null;
  @ApiPropertyOptional() lastSignInAt?: Date | null;
  @ApiPropertyOptional() blockedReason?: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
