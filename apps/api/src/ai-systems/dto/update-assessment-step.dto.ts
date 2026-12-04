import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateAssessmentStepDto {
  // All fields optional — this is a true PATCH. Callers can update just
  // `notes` or just `completed` without having to send all three. Earlier
  // shape required `completed` which broke the notes-only PATCH path
  // from the AiConformitySteps notes textarea (PR #182).
  @ApiProperty({
    description: 'Whether this step is completed',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiProperty({
    description: 'S3 key for uploaded evidence document',
    required: false,
    example: 'evidence/risk-management-report.pdf',
  })
  @IsOptional()
  @IsString()
  evidenceS3Key?: string;

  @ApiProperty({
    description: 'Notes or comments about this step',
    required: false,
    example: 'Risk management system documented and reviewed by CTO.',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
