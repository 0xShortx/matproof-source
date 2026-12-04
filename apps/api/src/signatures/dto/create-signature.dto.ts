import { IsEnum, IsObject, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SignatureEntityType } from '@matproof/db';

export class CreateSignatureDto {
  @ApiProperty({ enum: SignatureEntityType })
  @IsEnum(SignatureEntityType)
  entityType: SignatureEntityType;

  @ApiProperty({ description: 'ID of the entity being signed' })
  @IsString()
  entityId: string;

  @ApiProperty({
    description:
      'Canonical artefact content being attested (hashed server-side; key order is normalised)',
    type: Object,
  })
  @IsObject()
  content: Record<string, unknown>;
}

export class VerifySignatureDto {
  @ApiProperty({
    required: false,
    description: 'Current artefact content to re-hash and compare',
    type: Object,
  })
  @IsObject()
  content?: Record<string, unknown>;
}
