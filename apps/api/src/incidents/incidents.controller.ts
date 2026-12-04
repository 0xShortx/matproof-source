import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';
import { IncidentsService } from './incidents.service';

@ApiTags('ICT Incidents')
@Controller({ path: 'incidents', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List all ICT incidents for organization' })
  @ApiResponse({ status: 200, description: 'List of incidents' })
  async getAllIncidents(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const incidents = await this.incidentsService.findAllByOrganization(organizationId);

    return {
      data: incidents,
      count: incidents.length,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Get('stats')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get incident statistics (severity/status counts)' })
  @ApiResponse({ status: 200, description: 'Incident statistics' })
  async getStats(
    @OrganizationId() organizationId: string,
  ) {
    return this.incidentsService.getStats(organizationId);
  }

  @Get(':id')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get a single ICT incident' })
  @ApiParam({ name: 'id', description: 'Incident ID' })
  @ApiResponse({ status: 200, description: 'Incident details' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  async getIncidentById(
    @Param('id') incidentId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const incident = await this.incidentsService.findById(incidentId, organizationId);

    return {
      ...incident,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post()
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Report a new ICT incident' })
  @ApiBody({ type: CreateIncidentDto })
  @ApiResponse({ status: 201, description: 'Incident created' })
  async createIncident(
    @Body() dto: CreateIncidentDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const incident = await this.incidentsService.create(
      organizationId,
      dto,
      authContext,
    );

    return {
      ...incident,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Patch(':id')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update an ICT incident' })
  @ApiParam({ name: 'id', description: 'Incident ID' })
  @ApiBody({ type: UpdateIncidentDto })
  @ApiResponse({ status: 200, description: 'Incident updated' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  async updateIncident(
    @Param('id') incidentId: string,
    @Body() dto: UpdateIncidentDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const updated = await this.incidentsService.updateById(
      incidentId,
      organizationId,
      dto,
    );

    return {
      ...updated,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Delete(':id')
  @RequirePermission('finding', 'delete')
  @ApiOperation({ summary: 'Delete an ICT incident' })
  @ApiParam({ name: 'id', description: 'Incident ID' })
  @ApiResponse({ status: 200, description: 'Incident deleted' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  async deleteIncident(
    @Param('id') incidentId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const result = await this.incidentsService.deleteById(incidentId, organizationId);

    return {
      ...result,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Patch(':id/classify')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Classify an incident as major (triggers BaFin timeline)' })
  @ApiParam({ name: 'id', description: 'Incident ID' })
  @ApiResponse({ status: 200, description: 'Incident classified as major' })
  async classifyIncident(
    @Param('id') incidentId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const updated = await this.incidentsService.classifyAsMajor(
      incidentId,
      organizationId,
    );

    return {
      ...updated,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post(':id/bafin-report')
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Generate BaFin report data for an incident' })
  @ApiParam({ name: 'id', description: 'Incident ID' })
  @ApiResponse({ status: 200, description: 'BaFin report data generated' })
  async generateBaFinReport(
    @Param('id') incidentId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.incidentsService.generateBaFinReport(incidentId, organizationId, authContext.locale);
  }
}
