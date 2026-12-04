import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export enum AnnexIvSyncSource {
  huggingface = 'huggingface',
  mlflow = 'mlflow',
  sagemaker = 'sagemaker',
  vertex_ai = 'vertex_ai',
  github = 'github',
}

export class SyncFromConnectorDto {
  @ApiProperty({
    description:
      'External registry to pull from. "huggingface", "mlflow" and "github" are implemented today; "sagemaker" and "vertex_ai" return 400.',
    enum: AnnexIvSyncSource,
    example: AnnexIvSyncSource.huggingface,
  })
  @IsEnum(AnnexIvSyncSource)
  source: AnnexIvSyncSource;

  @ApiProperty({
    description:
      'Provider-specific entity ID. HuggingFace: model slug like "meta-llama/Llama-2-7b". MLflow: "model-name/version" like "fraud-detector/3".',
    example: 'meta-llama/Llama-2-7b',
  })
  @IsString()
  @IsNotEmpty()
  entityId: string;

  @ApiPropertyOptional({
    description:
      'Overwrite existing section fields instead of preserving user edits. Default false — sync only fills in null/undefined fields.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;

  // ---------- MLflow-specific ----------

  @ApiPropertyOptional({
    description:
      'MLflow tracking server URL. Required when source=mlflow (no public default).',
    example: 'https://mlflow.example.com',
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  serverUrl?: string;

  @ApiPropertyOptional({
    description:
      'Bearer token for MLflow auth (Databricks PAT or similar). Optional for open MLflow servers.',
  })
  @IsOptional()
  @IsString()
  bearerToken?: string;

  // ---------- GitHub-specific ----------

  @ApiPropertyOptional({
    description:
      'GitHub PAT or installation token. Optional for public repos (60/hr unauthenticated rate limit applies). Required for private repos.',
  })
  @IsOptional()
  @IsString()
  githubToken?: string;
}
