import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const TRIAGE_ACTIONS = [
  'sanction',
  'prohibit',
  'ignore',
  'review',
  'reopen',
] as const;
export type TriageAction = (typeof TRIAGE_ACTIONS)[number];

export class TriageShadowAiSignalDto {
  @ApiProperty({
    enum: TRIAGE_ACTIONS,
    description:
      'sanction → register into the AI System registry; prohibit / ignore / review / reopen move status only.',
  })
  @IsIn(TRIAGE_ACTIONS)
  action!: TriageAction;

  @ApiPropertyOptional({ description: 'Optional triage note.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
