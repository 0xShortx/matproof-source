import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
// Editable section payloads are JSON blobs whose internal shape matches the
// FRIA generator's zod output (see fria-generator-task.ts). We don't
// re-validate the inner shape here — the wizard is the single producer and
// the LLM scaffold's zod schema already constrains the structure. Treating
// these as opaque JSON keeps the DTO simple and lets the section shapes
// evolve without controller-side changes.

export class UpdateFriaDto {
  @ApiPropertyOptional({
    description: 'Art. 27(1)(a) — system description JSON',
  })
  @IsOptional()
  @IsObject()
  systemDescription?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Art. 27(1)(b) — affected persons JSON' })
  @IsOptional()
  @IsObject()
  affectedPersons?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Art. 27(1)(c) — per-Charter-right risk evaluation JSON',
  })
  @IsOptional()
  riskEvaluation?: unknown; // array — class-validator @IsArray would reject objects shaped like {} from JSON

  @ApiPropertyOptional({
    description: 'Art. 27(1)(d) — human oversight measures JSON',
  })
  @IsOptional()
  @IsObject()
  humanOversightMeasures?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Art. 27(1)(d) — risk mitigation measures JSON',
  })
  @IsOptional()
  @IsObject()
  riskMitigation?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'When the next periodic review is due (ISO date)',
  })
  @IsOptional()
  @IsSensibleDateString()
  nextReviewAt?: string;
}
