import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum ReviewVerdictDto {
  none = 'none',
  minor = 'minor',
  substantial = 'substantial',
  needs_review = 'needs_review',
}

export class ReviewChangeDto {
  @ApiPropertyOptional({
    description:
      'Override the engine verdict. Omit to accept it. The original rationale is preserved either way — a reviewer records a decision, they do not rewrite what happened.',
    enum: ReviewVerdictDto,
  })
  @IsOptional()
  @IsEnum(ReviewVerdictDto)
  finalVerdict?: ReviewVerdictDto;

  @ApiPropertyOptional({
    description:
      'Reviewer note, appended to the engine rationale. Required in practice when overriding, so the override is defensible later.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
