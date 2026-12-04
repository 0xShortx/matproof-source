import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

/**
 * Per-section edits to a resilience-testing programme. All sections are JSON
 * while the wizard schema iterates (same rationale as the FRIA DTO). Approved /
 * archived programmes reject edits at the service layer.
 */
export class UpdateResilienceProgrammeDto {
  @ApiPropertyOptional({ description: 'Art. 24 — programme governance + risk-based test mix' })
  @IsOptional()
  @IsObject()
  programmeGovernance?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Art. 25 — ICT-system test inventory + cadence' })
  @IsOptional()
  @IsObject()
  testInventory?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Art. 26 — TLPT exercise summary + TIBER-EU alignment' })
  @IsOptional()
  @IsObject()
  tlptSummary?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Art. 27 — tester independence + competence' })
  @IsOptional()
  @IsObject()
  testerIndependence?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Executive summary narrative' })
  @IsOptional()
  @IsObject()
  executiveSummary?: Record<string, unknown>;
}
