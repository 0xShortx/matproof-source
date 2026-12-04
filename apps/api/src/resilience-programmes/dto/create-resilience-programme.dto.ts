import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString } from 'class-validator';

export class CreateResilienceProgrammeDto {
  @ApiProperty({
    description:
      'The DORA FrameworkInstance this resilience-testing programme evidences.',
  })
  @IsString()
  frameworkInstanceId!: string;

  @ApiPropertyOptional({
    description:
      'Programme reporting period start (ISO 8601). Defaults to the start of the current year.',
    example: '2026-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601()
  periodStart?: string;

  @ApiPropertyOptional({
    description:
      'Programme reporting period end (ISO 8601). Defaults to the end of the current year.',
    example: '2026-12-31T23:59:59.999Z',
  })
  @IsOptional()
  @IsISO8601()
  periodEnd?: string;
}
