import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { AnnexIvStatus } from '@matproof/db';

// Each section is opaque JSON at the controller boundary — shape is
// enforced by section-types.ts at the service / wizard layer. Keeps the
// DTO surface stable while sections iterate.
export class UpdateAnnexIvDto {
  @ApiPropertyOptional({ enum: AnnexIvStatus })
  @IsOptional()
  @IsEnum(AnnexIvStatus)
  status?: AnnexIvStatus;

  @ApiPropertyOptional({ description: 'Annex IV §1 — general description JSON' })
  @IsOptional()
  @IsObject()
  generalDescription?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §2 — detailed description JSON' })
  @IsOptional()
  @IsObject()
  detailedDescription?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §3 — monitoring / functioning / control JSON' })
  @IsOptional()
  @IsObject()
  monitoringControlling?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §4 — performance + limitations JSON' })
  @IsOptional()
  @IsObject()
  performanceLimitations?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §5 — risk management system JSON' })
  @IsOptional()
  @IsObject()
  riskManagement?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §6 — lifecycle changes JSON' })
  @IsOptional()
  @IsObject()
  changesMade?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §7 — harmonised standards applied JSON' })
  @IsOptional()
  @IsObject()
  standardsApplied?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §8 — EU declaration of conformity copy JSON' })
  @IsOptional()
  @IsObject()
  euDeclaration?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Annex IV §9 — post-market monitoring plan JSON' })
  @IsOptional()
  @IsObject()
  postMarketMonitoring?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Git repository URL for source code reference' })
  @IsOptional()
  @IsString()
  gitRepoUrl?: string;

  @ApiPropertyOptional({ description: 'Pinned git commit SHA' })
  @IsOptional()
  @IsString()
  gitCommitSha?: string;
}
