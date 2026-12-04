import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Connect a cloud account for Prowler scanning. Multi-provider: AWS / Azure /
 * GCP. Credentials are write-only (never returned) and encrypted via
 * CredentialVaultService before persistence; the per-provider required keys are
 * validated in the service.
 *
 * NestJS ValidationPipe runs with whitelist + forbidNonWhitelisted (gotcha #2),
 * so every top-level field needs a decorator. `credentials` is an opaque object
 * (its provider-specific keys pass through untouched).
 */
export class CreateCloudAccountDto {
  @ApiProperty({ enum: ['aws', 'azure', 'gcp', 'kubernetes', 'm365'] })
  @IsIn(['aws', 'azure', 'gcp', 'kubernetes', 'm365'])
  provider!: 'aws' | 'azure' | 'gcp' | 'kubernetes' | 'm365';

  @ApiProperty({ description: 'Cloud account / subscription / project id' })
  @IsString()
  @MaxLength(200)
  accountId!: string;

  @ApiProperty({ required: false, description: 'Friendly label, e.g. "production"' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiProperty({ type: [String], required: false, description: 'AWS only; others scan all' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  regions?: string[];

  /**
   * Provider-specific credentials (write-only):
   *   aws   → { accessKeyId, secretAccessKey, sessionToken? }
   *   azure → { tenantId, clientId, clientSecret }
   *   gcp   → { serviceAccountKey } (the full service-account JSON string)
   */
  @ApiProperty({ description: 'Provider-specific credentials object' })
  @IsObject()
  credentials!: Record<string, string>;
}
