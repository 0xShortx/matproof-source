import { IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * "Bring your own signature" path for the EU declaration of conformity:
 * the provider signs externally (eIDAS QES, DocuSign, wet-ink scan, etc.)
 * and uploads the signed PDF. Matproof stores it, records its SHA-256, and
 * platform-attests the upload — the legally-binding signature is the
 * provider's own, not ours.
 */
export class UploadSignedDeclarationDto {
  @ApiProperty({ description: 'Base64-encoded signed declaration PDF' })
  @IsString()
  fileData: string;

  @ApiPropertyOptional({ description: 'Original file name', example: 'declaration-signed.pdf' })
  @IsOptional()
  @IsString()
  fileName?: string;

  @ApiPropertyOptional({ description: 'Name of the legal signatory' })
  @IsOptional()
  @IsString()
  signatory?: string;

  @ApiPropertyOptional({ description: 'Role/title of the signatory' })
  @IsOptional()
  @IsString()
  signatoryRole?: string;
}
