import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsEnum,
} from 'class-validator';
import { SbomFormat } from '@matproof/db';

export class UploadSbomDto {
  @ApiProperty({
    description: 'Raw SBOM data (CycloneDX or SPDX JSON)',
    example: { bomFormat: 'CycloneDX', specVersion: '1.5', components: [] },
  })
  @IsNotEmpty()
  rawData: any;

  @ApiProperty({
    description: 'SBOM format',
    enum: SbomFormat,
    default: SbomFormat.cyclonedx,
  })
  @IsOptional()
  @IsEnum(SbomFormat)
  format?: SbomFormat;

  @ApiProperty({
    description: 'Format version (e.g. 1.5 for CycloneDX)',
    required: false,
  })
  @IsOptional()
  @IsString()
  formatVersion?: string;

  @ApiProperty({
    description: 'Tool that generated the SBOM',
    required: false,
    example: 'syft',
  })
  @IsOptional()
  @IsString()
  generatedBy?: string;
}
