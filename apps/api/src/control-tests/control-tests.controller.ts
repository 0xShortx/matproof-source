import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { AuthContext } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { ControlTestsService } from './control-tests.service';
import { CreateControlTestDto } from './dto/create-control-test.dto';
import { UpdateControlTestDto } from './dto/update-control-test.dto';
import { CreateSampleDto, UpdateSampleDto } from './dto/sample.dto';

@ApiTags('Control Tests')
@ApiBearerAuth()
@ApiSecurity('apikey')
@ApiHeader({ name: 'X-Organization-Id', required: false })
@UseGuards(HybridAuthGuard, PermissionGuard)
@Controller({ path: 'control-tests', version: '1' })
export class ControlTestsController {
  constructor(private readonly service: ControlTestsService) {}

  @Get()
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'List control tests (optionally filtered by control)' })
  async list(
    @AuthContext() ctx: AuthContextType,
    @Query('controlId') controlId?: string,
  ) {
    return { data: await this.service.list(ctx.organizationId, controlId) };
  }

  @Get(':id')
  @RequirePermission('audit', 'read')
  @ApiOperation({ summary: 'Get a control test with its samples' })
  async get(@AuthContext() ctx: AuthContextType, @Param('id') id: string) {
    return { data: await this.service.get(id, ctx.organizationId) };
  }

  @Post()
  @RequirePermission('audit', 'create')
  @ApiOperation({ summary: 'Create a control test' })
  async create(
    @AuthContext() ctx: AuthContextType,
    @Body() dto: CreateControlTestDto,
  ) {
    return {
      data: await this.service.create(ctx.organizationId, ctx.memberId, dto),
    };
  }

  @Patch(':id')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update a control test' })
  async update(
    @AuthContext() ctx: AuthContextType,
    @Param('id') id: string,
    @Body() dto: UpdateControlTestDto,
  ) {
    return { data: await this.service.update(id, ctx.organizationId, dto) };
  }

  @Delete(':id')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Delete a control test' })
  async remove(@AuthContext() ctx: AuthContextType, @Param('id') id: string) {
    return { data: await this.service.remove(id, ctx.organizationId) };
  }

  @Post(':id/review')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Mark a completed test as reviewed (sign-off)' })
  async review(@AuthContext() ctx: AuthContextType, @Param('id') id: string) {
    return {
      data: await this.service.review(id, ctx.organizationId, ctx.memberId),
    };
  }

  @Post(':id/samples')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Add a sample to a control test' })
  async addSample(
    @AuthContext() ctx: AuthContextType,
    @Param('id') id: string,
    @Body() dto: CreateSampleDto,
  ) {
    return { data: await this.service.addSample(id, ctx.organizationId, dto) };
  }

  @Patch(':id/samples/:sampleId')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Update a control-test sample' })
  async updateSample(
    @AuthContext() ctx: AuthContextType,
    @Param('sampleId') sampleId: string,
    @Body() dto: UpdateSampleDto,
  ) {
    return {
      data: await this.service.updateSample(sampleId, ctx.organizationId, dto),
    };
  }

  @Delete(':id/samples/:sampleId')
  @RequirePermission('audit', 'update')
  @ApiOperation({ summary: 'Delete a control-test sample' })
  async removeSample(
    @AuthContext() ctx: AuthContextType,
    @Param('sampleId') sampleId: string,
  ) {
    return {
      data: await this.service.removeSample(sampleId, ctx.organizationId),
    };
  }
}
