import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class SealAnnexIvDto {
  @ApiPropertyOptional({
    description:
      'Why this version was sealed. Shown in the version history and in the exported file, so an auditor can see what prompted each snapshot.',
    example: 'Substantial modification: base model upgraded to screener-v3',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({
    description: 'Optional short human label for this version.',
    example: 'pre-notified-body submission',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  versionLabel?: string;

  @ApiPropertyOptional({
    description:
      'Seal even when the content is byte-identical to the previous version. Default false — a duplicate seal is usually an accidental double-submit, and a history full of identical snapshots is harder to audit, not more complete.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}
