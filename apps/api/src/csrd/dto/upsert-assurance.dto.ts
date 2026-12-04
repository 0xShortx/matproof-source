import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  Max,
} from 'class-validator';

export enum CsrdAssuranceLevelDto {
  limited = 'limited',
  reasonable = 'reasonable',
}

export class UpsertAssuranceDto {
  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  @ApiProperty({ description: 'Assurance provider name', example: 'Deloitte' })
  @IsString()
  assuranceProvider: string;

  @ApiProperty({
    description: 'Assurance level',
    enum: CsrdAssuranceLevelDto,
    example: 'limited',
  })
  @IsEnum(CsrdAssuranceLevelDto)
  assuranceLevel: CsrdAssuranceLevelDto;

  @ApiProperty({ description: 'Scope of assurance engagement', required: false })
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiProperty({ description: 'Additional notes', required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
