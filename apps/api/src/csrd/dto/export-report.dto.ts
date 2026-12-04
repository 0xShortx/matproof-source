import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, Min, Max } from 'class-validator';

export enum ReportFormatDto {
  pdf = 'pdf',
  excel = 'excel',
}

export class ExportReportDto {
  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  @ApiProperty({
    description: 'Export format',
    enum: ReportFormatDto,
    example: 'pdf',
  })
  @IsEnum(ReportFormatDto)
  format: ReportFormatDto;
}
