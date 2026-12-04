import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { db } from '@matproof/db';
import { tasks } from '@trigger.dev/sdk/v3';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UploadSbomDto } from './dto/upload-sbom.dto';
import { CreateSecurityUpdateDto } from './dto/create-security-update.dto';
import { UpdateSecurityUpdateDto } from './dto/update-security-update.dto';
import { UpdateChecklistItemDto } from './dto/update-checklist-item.dto';

const DEFAULT_CRA_CHECKLIST = [
  {
    id: 'art10_security_properties',
    title: 'Security Properties (Art. 10.1)',
    description:
      'Product designed with appropriate level of cybersecurity',
    completed: false,
  },
  {
    id: 'art10_no_known_vulns',
    title: 'No Known Vulnerabilities (Art. 10.2)',
    description:
      'Delivered without known exploitable vulnerabilities',
    completed: false,
  },
  {
    id: 'art10_secure_default',
    title: 'Secure by Default (Art. 10.3)',
    description:
      'Secure default configuration with option to reset',
    completed: false,
  },
  {
    id: 'art10_confidentiality',
    title: 'Data Confidentiality (Art. 10.4)',
    description:
      'Protect confidentiality of stored and transmitted data',
    completed: false,
  },
  {
    id: 'art10_integrity',
    title: 'Data Integrity (Art. 10.5)',
    description:
      'Protect integrity of stored and transmitted data',
    completed: false,
  },
  {
    id: 'art10_data_minimization',
    title: 'Data Minimization (Art. 10.6)',
    description:
      'Process only necessary data for intended purpose',
    completed: false,
  },
  {
    id: 'art10_availability',
    title: 'Availability & Resilience (Art. 10.7)',
    description:
      'Designed to ensure availability and resilience',
    completed: false,
  },
  {
    id: 'art10_attack_surface',
    title: 'Attack Surface Minimization (Art. 10.8)',
    description:
      'Minimize attack surface, limit impact of exploitation',
    completed: false,
  },
  {
    id: 'art11_sbom',
    title: 'SBOM Documentation (Art. 11)',
    description:
      'Software bill of materials documented and maintained',
    completed: false,
  },
  {
    id: 'art12_vuln_handling',
    title: 'Vulnerability Handling (Art. 12)',
    description:
      'Effective vulnerability handling process in place',
    completed: false,
  },
  {
    id: 'art13_security_updates',
    title: 'Security Updates (Art. 13)',
    description:
      'Free security updates provided for support period',
    completed: false,
  },
  {
    id: 'art14_reporting',
    title: 'Vulnerability Reporting (Art. 14)',
    description:
      'Actively exploited vulnerabilities reported to ENISA',
    completed: false,
  },
  {
    id: 'art15_support_period',
    title: 'Support Period (Art. 15)',
    description:
      'Support period defined and security updates provided',
    completed: false,
  },
];

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  async findAllByOrganization(organizationId: string) {
    try {
      const products = await db.product.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              sboms: true,
              vulnerabilities: true,
              securityUpdates: true,
              incidents: true,
            },
          },
        },
      });

      this.logger.log(
        `Retrieved ${products.length} products for organization ${organizationId}`,
      );
      return products;
    } catch (error) {
      this.logger.error(
        `Failed to retrieve products for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async findById(id: string, organizationId: string) {
    try {
      const product = await db.product.findFirst({
        where: { id, organizationId },
        include: {
          sboms: {
            orderBy: { uploadedAt: 'desc' },
            select: {
              id: true,
              format: true,
              formatVersion: true,
              generatedBy: true,
              componentCount: true,
              generatedAt: true,
              uploadedAt: true,
              createdAt: true,
            },
          },
          vulnerabilities: {
            orderBy: { createdAt: 'desc' },
          },
          securityUpdates: {
            orderBy: { releaseDate: 'desc' },
          },
          incidents: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              title: true,
              status: true,
              severity: true,
              createdAt: true,
            },
          },
        },
      });

      if (!product) {
        throw new NotFoundException(
          `Product with ID ${id} not found in organization ${organizationId}`,
        );
      }

      this.logger.log(`Retrieved product: ${product.name} (${id})`);
      return product;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to retrieve product ${id}:`, error);
      throw error;
    }
  }

  async create(organizationId: string, dto: CreateProductDto) {
    try {
      const data: any = {
        ...dto,
        organizationId,
      };

      if (dto.releaseDate) {
        data.releaseDate = new Date(dto.releaseDate);
      }

      const product = await db.product.create({ data });

      this.logger.log(
        `Created product: ${product.name} (${product.id}) for organization ${organizationId}`,
      );

      // Fire-and-forget: trigger CRA classification
      try {
        await tasks.trigger('product-cra-classification', {
          productId: product.id,
          organizationId,
          name: product.name,
          description: product.description ?? undefined,
        });
        this.logger.log(
          `Triggered CRA classification for product ${product.id}`,
        );
      } catch (error) {
        this.logger.warn(
          `Failed to trigger CRA classification for product ${product.id}:`,
          error instanceof Error ? error.message : 'Unknown error',
        );
      }

      return product;
    } catch (error) {
      this.logger.error(
        `Failed to create product for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async updateById(id: string, organizationId: string, dto: UpdateProductDto) {
    try {
      await this.findById(id, organizationId);

      const data: any = { ...dto };
      const dateFields = ['releaseDate', 'endOfSupportDate'];
      for (const field of dateFields) {
        if (data[field]) {
          data[field] = new Date(data[field]);
        }
      }

      const updated = await db.product.update({
        where: { id },
        data,
      });

      this.logger.log(`Updated product: ${updated.name} (${id})`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update product ${id}:`, error);
      throw error;
    }
  }

  async deleteById(id: string, organizationId: string) {
    try {
      const existing = await this.findById(id, organizationId);

      await db.product.delete({ where: { id } });

      this.logger.log(`Deleted product: ${existing.name} (${id})`);
      return {
        message: 'Product deleted successfully',
        deletedProduct: { id: existing.id, name: existing.name },
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to delete product ${id}:`, error);
      throw error;
    }
  }

  async getStats(organizationId: string) {
    try {
      const [byCraClass, byStatus, byConformityStatus, total] =
        await Promise.all([
          db.product.groupBy({
            by: ['craClass'],
            where: { organizationId },
            _count: { craClass: true },
          }),
          db.product.groupBy({
            by: ['status'],
            where: { organizationId },
            _count: { status: true },
          }),
          db.product.groupBy({
            by: ['conformityStatus'],
            where: { organizationId },
            _count: { conformityStatus: true },
          }),
          db.product.count({ where: { organizationId } }),
        ]);

      return {
        total,
        byCraClass: byCraClass.reduce(
          (acc: Record<string, number>, item: any) => ({
            ...acc,
            [item.craClass]: item._count.craClass,
          }),
          {},
        ),
        byStatus: byStatus.reduce(
          (acc: Record<string, number>, item: any) => ({
            ...acc,
            [item.status]: item._count.status,
          }),
          {},
        ),
        byConformityStatus: byConformityStatus.reduce(
          (acc: Record<string, number>, item: any) => ({
            ...acc,
            [item.conformityStatus]: item._count.conformityStatus,
          }),
          {},
        ),
      };
    } catch (error) {
      this.logger.error(
        `Failed to get product stats for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async uploadSbom(
    productId: string,
    organizationId: string,
    dto: UploadSbomDto,
  ) {
    try {
      await this.findById(productId, organizationId);

      // Count components from SBOM data
      let componentCount = 0;
      const rawData = dto.rawData;
      if (rawData && typeof rawData === 'object') {
        // CycloneDX format
        if (Array.isArray(rawData.components)) {
          componentCount = rawData.components.length;
        }
        // SPDX format
        else if (Array.isArray(rawData.packages)) {
          componentCount = rawData.packages.length;
        }
      }

      const sbom = await db.sbom.create({
        data: {
          productId,
          organizationId,
          format: dto.format || 'cyclonedx',
          formatVersion: dto.formatVersion,
          generatedBy: dto.generatedBy,
          componentCount,
          rawData,
          generatedAt: new Date(),
        },
      });

      this.logger.log(
        `Uploaded SBOM (${sbom.id}) with ${componentCount} components for product ${productId}`,
      );

      // Fire-and-forget: trigger vulnerability scan if SBOM has components
      if (componentCount > 0) {
        try {
          await tasks.trigger('product-vulnerability-scan', {
            productId,
            organizationId,
            sbomId: sbom.id,
          });
          this.logger.log(
            `Triggered vulnerability scan for SBOM ${sbom.id} (${componentCount} components)`,
          );
        } catch (error) {
          this.logger.warn(
            `Failed to trigger vulnerability scan for SBOM ${sbom.id}:`,
            error instanceof Error ? error.message : 'Unknown error',
          );
        }
      }

      return sbom;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to upload SBOM for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  async findSbomsByProduct(productId: string, organizationId: string) {
    try {
      await this.findById(productId, organizationId);

      const sboms = await db.sbom.findMany({
        where: { productId, organizationId },
        orderBy: { uploadedAt: 'desc' },
        select: {
          id: true,
          format: true,
          formatVersion: true,
          generatedBy: true,
          componentCount: true,
          generatedAt: true,
          uploadedAt: true,
          createdAt: true,
        },
      });

      return sboms;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to retrieve SBOMs for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  // --- Compliance Checklist ---

  async getComplianceChecklist(productId: string, organizationId: string) {
    try {
      const product = await this.findById(productId, organizationId);

      let checklist = product.complianceChecklist as any[];

      // Initialize with defaults if empty
      if (!checklist || !Array.isArray(checklist) || checklist.length === 0) {
        checklist = JSON.parse(JSON.stringify(DEFAULT_CRA_CHECKLIST));
        await db.product.update({
          where: { id: productId },
          data: { complianceChecklist: checklist },
        });
      }

      const completed = checklist.filter((item: any) => item.completed).length;
      const total = checklist.length;

      return {
        checklist,
        progress: {
          completed,
          total,
          percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to get compliance checklist for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  async updateChecklistItem(
    productId: string,
    organizationId: string,
    itemId: string,
    dto: UpdateChecklistItemDto,
  ) {
    try {
      const product = await this.findById(productId, organizationId);

      let checklist = product.complianceChecklist as any[];
      if (!checklist || !Array.isArray(checklist) || checklist.length === 0) {
        checklist = JSON.parse(JSON.stringify(DEFAULT_CRA_CHECKLIST));
      }

      const itemIndex = checklist.findIndex((item: any) => item.id === itemId);
      if (itemIndex === -1) {
        throw new NotFoundException(`Checklist item ${itemId} not found`);
      }

      checklist[itemIndex] = {
        ...checklist[itemIndex],
        completed: dto.completed,
        notes: dto.notes ?? checklist[itemIndex].notes,
        completedAt: dto.completed ? new Date().toISOString() : null,
      };

      const updated = await db.product.update({
        where: { id: productId },
        data: { complianceChecklist: checklist },
      });

      const completed = checklist.filter((item: any) => item.completed).length;
      const total = checklist.length;

      this.logger.log(
        `Updated checklist item ${itemId} for product ${productId}`,
      );

      return {
        checklist,
        progress: {
          completed,
          total,
          percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to update checklist item ${itemId} for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  // --- Security Updates CRUD ---

  async getSecurityUpdates(productId: string, organizationId: string) {
    try {
      await this.findById(productId, organizationId);

      const updates = await db.securityUpdate.findMany({
        where: { productId, organizationId },
        orderBy: { releaseDate: 'desc' },
      });

      return updates;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to get security updates for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  async createSecurityUpdate(
    productId: string,
    organizationId: string,
    dto: CreateSecurityUpdateDto,
  ) {
    try {
      await this.findById(productId, organizationId);

      const update = await db.securityUpdate.create({
        data: {
          productId,
          organizationId,
          version: dto.version,
          releaseDate: new Date(dto.releaseDate),
          description: dto.description,
          cveIds: dto.cveIds || [],
          isEmergency: dto.isEmergency || false,
        },
      });

      this.logger.log(
        `Created security update ${update.id} for product ${productId}`,
      );
      return update;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to create security update for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  async updateSecurityUpdate(
    updateId: string,
    organizationId: string,
    dto: UpdateSecurityUpdateDto,
  ) {
    try {
      const existing = await db.securityUpdate.findFirst({
        where: { id: updateId, organizationId },
      });

      if (!existing) {
        throw new NotFoundException(
          `Security update ${updateId} not found in organization ${organizationId}`,
        );
      }

      const data: any = { ...dto };
      if (data.releaseDate) {
        data.releaseDate = new Date(data.releaseDate);
      }

      const updated = await db.securityUpdate.update({
        where: { id: updateId },
        data,
      });

      this.logger.log(`Updated security update ${updateId}`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to update security update ${updateId}:`,
        error,
      );
      throw error;
    }
  }

  async deleteSecurityUpdate(updateId: string, organizationId: string) {
    try {
      const existing = await db.securityUpdate.findFirst({
        where: { id: updateId, organizationId },
      });

      if (!existing) {
        throw new NotFoundException(
          `Security update ${updateId} not found in organization ${organizationId}`,
        );
      }

      await db.securityUpdate.delete({ where: { id: updateId } });

      this.logger.log(`Deleted security update ${updateId}`);
      return { message: 'Security update deleted successfully' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to delete security update ${updateId}:`,
        error,
      );
      throw error;
    }
  }
}
