import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min, Max } from 'class-validator';

export class SeedDisclosuresFromDmaDto {
  @ApiProperty({
    description: 'Reporting year to seed disclosures for',
    example: 2025,
  })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;
}
