import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
} from 'class-validator';

export enum AnnexIvConnectorSourceDto {
  huggingface = 'huggingface',
  mlflow = 'mlflow',
  github = 'github',
}

export class UpsertConnectorConfigDto {
  @ApiProperty({
    description:
      'Registry to keep this system\'s technical file in step with. One config per source per AI system.',
    enum: AnnexIvConnectorSourceDto,
  })
  @IsEnum(AnnexIvConnectorSourceDto)
  source: AnnexIvConnectorSourceDto;

  @ApiProperty({
    description:
      'Provider-specific entity. HuggingFace: model slug ("meta-llama/Llama-2-7b"). MLflow: "model-name/version". GitHub: "owner/repo".',
    example: 'acme/screener',
  })
  @IsString()
  @IsNotEmpty()
  entityId: string;

  @ApiPropertyOptional({
    description: 'MLflow tracking server base URL. Required for the mlflow source.',
    example: 'https://mlflow.internal.acme.com',
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  serverUrl?: string;

  @ApiPropertyOptional({
    description:
      'Credential for this source (MLflow bearer token, GitHub PAT). Encrypted at rest and never returned by the API. Omit to leave an existing credential unchanged; pass an empty string to clear it.',
  })
  @IsOptional()
  @IsString()
  credential?: string;

  @ApiPropertyOptional({
    description:
      'How often to re-verify from this source, in hours. Default 168 (weekly). Minimum 1, maximum 8760 (a year).',
    default: 168,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8760)
  syncIntervalHours?: number;

  @ApiPropertyOptional({
    description:
      'Pause syncing without deleting the config. A paused connector stops re-verifying, so the affected sections will age into stale.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
