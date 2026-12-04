import { Body, Controller, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, IsObject } from 'class-validator';
import { LeadsService } from './leads.service';
import { Public } from '../auth/public.decorator';

class CreateLeadDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

@ApiTags('Leads')
/**
 * Landing-page lead capture: called by anonymous visitors before any account
 * exists, so there is nothing to authenticate against. Rate limiting is the
 * only sensible control here (ThrottlerGuard applies globally). Marked @Public
 * deliberately.
 */
@Public()
@Controller({ path: 'leads', version: '1' })
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new lead from landing page' })
  @ApiResponse({ status: 201, description: 'Lead created successfully' })
  async create(@Body() createLeadDto: CreateLeadDto) {
    return this.leadsService.create(createLeadDto);
  }
}
