import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { CAPEvidenceLinkEntityType } from '@matproof/db';

export class LinkEvidenceDto {
  @ApiProperty({
    description: 'Type of entity being linked',
    enum: CAPEvidenceLinkEntityType,
  })
  @IsEnum(CAPEvidenceLinkEntityType)
  @IsNotEmpty()
  entityType: CAPEvidenceLinkEntityType;

  @ApiProperty({ description: 'ID of the entity being linked' })
  @IsString()
  @IsNotEmpty()
  entityId: string;

  @ApiProperty({ description: 'Optional note about this evidence link', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  note?: string;
}
