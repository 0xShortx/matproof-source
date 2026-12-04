import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
} from 'class-validator';
import {
  EsgDataQuality,
  GhgCalculationMethod,
  Scope3Category,
} from '@matproof/db';

export class UpsertScope3Dto {
  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  @ApiProperty({
    description: 'Scope 3 category (GHG Protocol cat 1-15)',
    enum: Scope3Category,
    example: 'cat_1_purchased_goods',
  })
  @IsEnum(Scope3Category)
  category: Scope3Category;

  @ApiProperty({ description: 'Activity amount (quantity of activity)', example: 1500 })
  @IsNumber()
  activityAmount: number;

  @ApiProperty({ description: 'Unit for activity amount', example: 'tonnes' })
  @IsString()
  activityUnit: string;

  @ApiProperty({ description: 'Emission factor in kg CO2e per unit', example: 2.5 })
  @IsNumber()
  emissionFactorKgCo2e: number;

  @ApiProperty({ description: 'Source of emission factor', example: 'DEFRA 2024' })
  @IsString()
  emissionFactorSource: string;

  @ApiProperty({
    description: 'Calculation method used',
    enum: GhgCalculationMethod,
    required: false,
  })
  @IsOptional()
  @IsEnum(GhgCalculationMethod)
  calculationMethod?: GhgCalculationMethod;

  @ApiProperty({
    description: 'Data quality level',
    enum: EsgDataQuality,
    required: false,
  })
  @IsOptional()
  @IsEnum(EsgDataQuality)
  dataQuality?: EsgDataQuality;

  @ApiProperty({ description: 'Whether this is a material category', required: false })
  @IsOptional()
  @IsBoolean()
  isMaterialCategory?: boolean;

  @ApiProperty({ description: 'Additional notes', required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
