import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Every property needs a class-validator decorator.
 *
 * The global ValidationPipe runs with whitelist + forbidNonWhitelisted, so an
 * undecorated property is not merely ignored — the request is rejected with
 * "property <name> should not exist". This class had no decorators at all, which
 * meant the admin Create & Send Invite button could never create a customer.
 * See docs/GOTCHAS.md.
 */
export class InviteClientDto {
  @ApiProperty({ description: 'Contact email; the invitation is sent here' })
  @IsEmail()
  email!: string;

  @ApiProperty({ description: 'Company name for the new organization' })
  @IsString()
  @MaxLength(200)
  companyName!: string;

  @ApiPropertyOptional({ enum: ['starter', 'professional', 'enterprise'] })
  @IsOptional()
  @IsIn(['starter', 'professional', 'enterprise'])
  plan?: 'starter' | 'professional' | 'enterprise';

  @ApiPropertyOptional({ description: 'Monthly price in cents' })
  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyPriceCents?: number;

  @ApiPropertyOptional({ description: 'Defaults to the contact email' })
  @IsOptional()
  @IsEmail()
  billingEmail?: string;

  @ApiPropertyOptional({ description: 'Internal notes, never shown to the client' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminNotes?: string;

  /**
   * Trial length in days. Omit for a customer with no expiry.
   *
   * Without this the admin path created open-ended access: no countdown, no
   * paywall, nothing to ever prompt payment. A prospect invited to "try it"
   * became a permanently free organization.
   */
  @ApiPropertyOptional({ description: 'Trial length in days; omit for no trial' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  trialDays?: number;
}
