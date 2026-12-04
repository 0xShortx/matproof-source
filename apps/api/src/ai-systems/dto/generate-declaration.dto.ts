import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsString, ArrayMinSize, IsOptional, IsBoolean } from 'class-validator';

export class GenerateDeclarationDto {
  @ApiProperty({
    description: 'Name of the person signing the declaration',
    example: 'Dr. Maria Schmidt',
  })
  @IsString()
  signatory: string;

  @ApiProperty({
    description: 'Role/title of the signatory',
    example: 'Chief Technology Officer',
  })
  @IsString()
  signatoryRole: string;

  @ApiProperty({
    description: 'List of harmonised standards or common specifications applied',
    example: ['EN ISO/IEC 17065', 'ISO/IEC 42001:2023', 'ISO/IEC 23894:2023'],
  })
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  standardsApplied: string[];

  // --- Annex V fields (Regulation (EU) 2024/1689). Optional: each falls back
  // to the stored AiSystem / assessment value when omitted, and is persisted
  // back when supplied, so the declaration can be completed from this one form.

  @ApiPropertyOptional({
    description: 'Annex V(8): place of issue of the declaration',
    example: 'Berlin, Germany',
  })
  @IsOptional()
  @IsString()
  place?: string;

  @ApiPropertyOptional({
    description: 'Annex V(2): provider legal address',
  })
  @IsOptional()
  @IsString()
  providerAddress?: string;

  @ApiPropertyOptional({
    description: 'Annex V(2): authorised representative name (providers outside the EU)',
  })
  @IsOptional()
  @IsString()
  authorisedRepName?: string;

  @ApiPropertyOptional({
    description: 'Annex V(2): authorised representative address',
  })
  @IsOptional()
  @IsString()
  authorisedRepAddress?: string;

  @ApiPropertyOptional({
    description: 'Annex V(5): whether the AI system processes personal data (drives the GDPR-conformity statement)',
  })
  @IsOptional()
  @IsBoolean()
  processesPersonalData?: boolean;

  @ApiPropertyOptional({
    description: 'Annex V(1)/(4): unique traceable reference of the system (serial / deployment id)',
  })
  @IsOptional()
  @IsString()
  systemReference?: string;
}
