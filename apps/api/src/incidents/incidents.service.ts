import {
  Injectable,
  NotFoundException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { db } from '@matproof/db';
import type { AuthContext } from '../auth/types';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';

@Injectable()
export class IncidentsService {
  private readonly logger = new Logger(IncidentsService.name);

  async findAllByOrganization(organizationId: string) {
    try {
      const incidents = await db.iCTIncident.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        include: {
          reportedBy: {
            include: {
              user: {
                select: { id: true, name: true, email: true, image: true },
              },
            },
          },
          assignee: {
            include: {
              user: {
                select: { id: true, name: true, email: true, image: true },
              },
            },
          },
          relatedVendor: {
            select: { id: true, name: true },
          },
        },
      });

      this.logger.log(
        `Retrieved ${incidents.length} incidents for organization ${organizationId}`,
      );
      return incidents;
    } catch (error) {
      this.logger.error(
        `Failed to retrieve incidents for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async findById(id: string, organizationId: string) {
    try {
      const incident = await db.iCTIncident.findFirst({
        where: { id, organizationId },
        include: {
          reportedBy: {
            include: { user: true },
          },
          assignee: {
            include: { user: true },
          },
          relatedVendor: true,
        },
      });

      if (!incident) {
        throw new NotFoundException(
          `Incident with ID ${id} not found in organization ${organizationId}`,
        );
      }

      this.logger.log(`Retrieved incident: ${incident.title} (${id})`);
      return incident;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to retrieve incident ${id}:`, error);
      throw error;
    }
  }

  async create(
    organizationId: string,
    dto: CreateIncidentDto,
    authContext: AuthContext,
  ) {
    const reportedById = dto.reportedById ?? authContext.memberId;
    if (!reportedById) {
      throw new BadRequestException(
        'reportedById is required when not authenticated as a member of the organization',
      );
    }

    try {
      const incident = await db.iCTIncident.create({
        data: {
          ...dto,
          reportedById,
          organizationId,
          detectedAt: dto.detectedAt ? new Date(dto.detectedAt) : undefined,
        },
      });

      this.logger.log(
        `Created incident: ${incident.title} (${incident.id}) for organization ${organizationId}`,
      );
      return incident;
    } catch (error) {
      this.logger.error(
        `Failed to create incident for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async updateById(id: string, organizationId: string, dto: UpdateIncidentDto) {
    try {
      await this.findById(id, organizationId);

      // Convert date strings to Date objects
      const data: any = { ...dto };
      const dateFields = [
        'detectedAt', 'classifiedAt', 'containedAt', 'resolvedAt', 'closedAt',
        'bafinInitialReportAt', 'bafinIntermediateReportAt', 'bafinFinalReportAt',
      ];
      for (const field of dateFields) {
        if (data[field]) {
          data[field] = new Date(data[field]);
        }
      }

      const updated = await db.iCTIncident.update({
        where: { id },
        data,
      });

      this.logger.log(`Updated incident: ${updated.title} (${id})`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update incident ${id}:`, error);
      throw error;
    }
  }

  async deleteById(id: string, organizationId: string) {
    try {
      const existing = await this.findById(id, organizationId);

      await db.iCTIncident.delete({ where: { id } });

      this.logger.log(`Deleted incident: ${existing.title} (${id})`);
      return {
        message: 'Incident deleted successfully',
        deletedIncident: { id: existing.id, title: existing.title },
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to delete incident ${id}:`, error);
      throw error;
    }
  }

  async getStats(organizationId: string) {
    try {
      const [byStatus, bySeverity, total] = await Promise.all([
        db.iCTIncident.groupBy({
          by: ['status'],
          where: { organizationId },
          _count: { status: true },
        }),
        db.iCTIncident.groupBy({
          by: ['severity'],
          where: { organizationId },
          _count: { severity: true },
        }),
        db.iCTIncident.count({ where: { organizationId } }),
      ]);

      return {
        total,
        byStatus: byStatus.reduce(
          (acc: Record<string, number>, item: any) => ({ ...acc, [item.status]: item._count.status }),
          {},
        ),
        bySeverity: bySeverity.reduce(
          (acc: Record<string, number>, item: any) => ({ ...acc, [item.severity]: item._count.severity }),
          {},
        ),
      };
    } catch (error) {
      this.logger.error(
        `Failed to get incident stats for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async classifyAsMajor(id: string, organizationId: string) {
    try {
      await this.findById(id, organizationId);

      const updated = await db.iCTIncident.update({
        where: { id },
        data: {
          bafinReportRequired: true,
          classifiedAt: new Date(),
          status: 'investigating',
        },
      });

      this.logger.log(`Classified incident ${id} as major (BaFin reporting required)`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to classify incident ${id}:`, error);
      throw error;
    }
  }

  async generateBaFinReport(id: string, organizationId: string, locale: string = 'de') {
    try {
      const incident = await db.iCTIncident.findFirst({
        where: { id, organizationId },
        include: {
          organization: { select: { name: true, leiCode: true } },
          reportedBy: { include: { user: { select: { name: true, email: true } } } },
          relatedVendor: { select: { name: true, leiCode: true } },
        },
      });

      if (!incident) {
        throw new NotFoundException(`Incident ${id} not found`);
      }

      // Determine report type based on what's been submitted
      let reportType = 'initial';
      if (incident.bafinFinalReportAt) {
        reportType = 'final';
      } else if (incident.bafinIntermediateReportAt) {
        reportType = 'intermediate';
      }

      return {
        reportType,
        referenceNumber: incident.bafinReferenceNumber || `INC-${incident.id}`,
        // The reporting entity is the financial entity that files, i.e. our
        // customer. Until 2026-09-05 this field carried the VENDOR's LEI, which
        // named the wrong legal person to BaFin on every major-incident report
        // that had a vendor attached. The provider now has its own block, where
        // DORA Art. 19 expects it. See F-019.
        entity: {
          name: incident.organization.name,
          leiCode: incident.organization.leiCode || null,
        },
        affectedThirdParty: incident.relatedVendor
          ? {
              name: incident.relatedVendor.name,
              leiCode: incident.relatedVendor.leiCode || null,
            }
          : null,
        incident: {
          detectedAt: incident.detectedAt,
          classifiedAt: incident.classifiedAt,
          description: incident.description,
          affectedServices: incident.affectedServices,
          clientsAffected: incident.affectedClientsEstimate,
          geographicSpread: incident.geographicSpread,
          dataLossOccurred: incident.dataLossOccurred,
          severity: incident.severity,
          economicImpact: incident.economicImpact,
        },
        actions: {
          containment: incident.containmentActions,
          resolution: incident.resolutionNotes,
          rootCause: incident.rootCause,
        },
        timeline: {
          detectedAt: incident.detectedAt,
          classifiedAt: incident.classifiedAt,
          containedAt: incident.containedAt,
          resolvedAt: incident.resolvedAt,
        },
        reportedBy: incident.reportedBy.user.name || incident.reportedBy.user.email,
        lessonsLearned: reportType === 'final' ? incident.lessonsLearned : undefined,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to generate BaFin report for incident ${id}:`, error);
      throw error;
    }
  }
}
