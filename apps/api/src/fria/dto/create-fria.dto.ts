import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { FriaReason } from '@matproof/db';

export class CreateFriaDto {
  @ApiProperty({
    description: 'AI System this FRIA scopes (must be high-risk under Art. 6 / Annex III)',
    example: 'ais_abc123',
  })
  @IsString()
  @IsNotEmpty()
  aiSystemId: string;

  @ApiProperty({
    description:
      'Why this FRIA is being created: first deployment, after substantial modification, or scheduled periodic review',
    enum: FriaReason,
    example: FriaReason.first_use,
  })
  @IsEnum(FriaReason)
  reasonForAssessment: FriaReason;
}
