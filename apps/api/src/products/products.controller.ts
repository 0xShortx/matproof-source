import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Res,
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
import type { Response } from 'express';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateVulnerabilityDto } from './dto/update-vulnerability.dto';
import { UploadSbomDto } from './dto/upload-sbom.dto';
import { CreateSecurityUpdateDto } from './dto/create-security-update.dto';
import { UpdateSecurityUpdateDto } from './dto/update-security-update.dto';
import { UpdateChecklistItemDto } from './dto/update-checklist-item.dto';
import { EnisaNotificationDto } from './dto/enisa-notification.dto';
import { ProductsService } from './products.service';
import { VulnerabilitiesService } from './vulnerabilities.service';
import { EnisaService } from './enisa.service';
import { ProductPdfGenerator } from './product-pdf-generator';

@ApiTags('Products')
@Controller({ path: 'products', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly vulnerabilitiesService: VulnerabilitiesService,
    private readonly enisaService: EnisaService,
    private readonly productPdfGenerator: ProductPdfGenerator,
  ) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List all products for organization' })
  @ApiResponse({ status: 200, description: 'List of products' })
  async getAllProducts(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const products =
      await this.productsService.findAllByOrganization(organizationId);

    return {
      data: products,
      count: products.length,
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
  @ApiOperation({
    summary: 'Get product statistics (CRA class, status, conformity counts)',
  })
  @ApiResponse({ status: 200, description: 'Product statistics' })
  async getStats(@OrganizationId() organizationId: string) {
    return this.productsService.getStats(organizationId);
  }

  @Get(':id')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get a single product with SBOMs and vulnerabilities' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'Product details' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async getProductById(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const product = await this.productsService.findById(
      productId,
      organizationId,
    );

    return {
      ...product,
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
  @ApiOperation({ summary: 'Create a new product' })
  @ApiBody({ type: CreateProductDto })
  @ApiResponse({ status: 201, description: 'Product created' })
  async createProduct(
    @Body() dto: CreateProductDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const product = await this.productsService.create(organizationId, dto);

    return {
      ...product,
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
  @ApiOperation({ summary: 'Update a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: UpdateProductDto })
  @ApiResponse({ status: 200, description: 'Product updated' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async updateProduct(
    @Param('id') productId: string,
    @Body() dto: UpdateProductDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const updated = await this.productsService.updateById(
      productId,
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
  @ApiOperation({ summary: 'Delete a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'Product deleted' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async deleteProduct(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const result = await this.productsService.deleteById(
      productId,
      organizationId,
    );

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

  @Post(':id/sboms/upload')
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Upload an SBOM for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: UploadSbomDto })
  @ApiResponse({ status: 201, description: 'SBOM uploaded' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async uploadSbom(
    @Param('id') productId: string,
    @Body() dto: UploadSbomDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const sbom = await this.productsService.uploadSbom(
      productId,
      organizationId,
      dto,
    );

    return {
      ...sbom,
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

  @Get(':id/sboms')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List SBOMs for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'List of SBOMs' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async getSboms(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const sboms = await this.productsService.findSbomsByProduct(
      productId,
      organizationId,
    );

    return {
      data: sboms,
      count: sboms.length,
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

  @Get(':id/vulnerabilities')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List vulnerabilities for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'List of vulnerabilities' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async getVulnerabilities(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const vulnerabilities =
      await this.vulnerabilitiesService.findByProduct(
        productId,
        organizationId,
      );

    return {
      data: vulnerabilities,
      count: vulnerabilities.length,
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

  @Post(':id/vulnerabilities/scan')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Scan product for vulnerabilities via OSV.dev',
  })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'Scan results summary' })
  @ApiResponse({ status: 404, description: 'Product or SBOM not found' })
  async scanVulnerabilities(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const result = await this.vulnerabilitiesService.scanProduct(
      productId,
      organizationId,
    );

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

  @Patch(':id/vulnerabilities/:vulnId')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update a vulnerability status' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'vulnId', description: 'Vulnerability ID' })
  @ApiBody({ type: UpdateVulnerabilityDto })
  @ApiResponse({ status: 200, description: 'Vulnerability updated' })
  @ApiResponse({ status: 404, description: 'Vulnerability not found' })
  async updateVulnerability(
    @Param('vulnId') vulnId: string,
    @Body() dto: UpdateVulnerabilityDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const updated = await this.vulnerabilitiesService.updateVulnerability(
      vulnId,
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

  // --- Compliance Checklist ---

  @Get(':id/compliance-checklist')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get CRA compliance checklist for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'Compliance checklist with progress' })
  async getComplianceChecklist(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.productsService.getComplianceChecklist(
      productId,
      organizationId,
    );
  }

  @Patch(':id/compliance-checklist/:itemId')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update a CRA compliance checklist item' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'itemId', description: 'Checklist item ID' })
  @ApiBody({ type: UpdateChecklistItemDto })
  @ApiResponse({ status: 200, description: 'Checklist item updated' })
  async updateChecklistItem(
    @Param('id') productId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateChecklistItemDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.productsService.updateChecklistItem(
      productId,
      organizationId,
      itemId,
      dto,
    );
  }

  // --- Security Updates ---

  @Get(':id/security-updates')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List security updates for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'List of security updates' })
  async getSecurityUpdates(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
  ) {
    const updates = await this.productsService.getSecurityUpdates(
      productId,
      organizationId,
    );
    return { data: updates, count: updates.length };
  }

  @Post(':id/security-updates')
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Create a security update for a product' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiBody({ type: CreateSecurityUpdateDto })
  @ApiResponse({ status: 201, description: 'Security update created' })
  async createSecurityUpdate(
    @Param('id') productId: string,
    @Body() dto: CreateSecurityUpdateDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.productsService.createSecurityUpdate(
      productId,
      organizationId,
      dto,
    );
  }

  @Patch(':id/security-updates/:updateId')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update a security update' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'updateId', description: 'Security Update ID' })
  @ApiBody({ type: UpdateSecurityUpdateDto })
  @ApiResponse({ status: 200, description: 'Security update updated' })
  async updateSecurityUpdate(
    @Param('updateId') updateId: string,
    @Body() dto: UpdateSecurityUpdateDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.productsService.updateSecurityUpdate(
      updateId,
      organizationId,
      dto,
    );
  }

  @Delete(':id/security-updates/:updateId')
  @RequirePermission('finding', 'delete')
  @ApiOperation({ summary: 'Delete a security update' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'updateId', description: 'Security Update ID' })
  @ApiResponse({ status: 200, description: 'Security update deleted' })
  async deleteSecurityUpdate(
    @Param('updateId') updateId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.productsService.deleteSecurityUpdate(
      updateId,
      organizationId,
    );
  }

  // --- ENISA Notifications ---

  @Post(':id/vulnerabilities/:vulnId/enisa/initiate')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Initiate ENISA notification workflow for a vulnerability' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'vulnId', description: 'Vulnerability ID' })
  @ApiResponse({ status: 200, description: 'ENISA notification initiated' })
  async initiateEnisaNotification(
    @Param('vulnId') vulnId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.enisaService.initiateNotification(vulnId, organizationId);
  }

  @Post(':id/vulnerabilities/:vulnId/enisa/advance')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Advance ENISA notification to next stage' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'vulnId', description: 'Vulnerability ID' })
  @ApiBody({ type: EnisaNotificationDto })
  @ApiResponse({ status: 200, description: 'ENISA notification advanced' })
  async advanceEnisaNotification(
    @Param('vulnId') vulnId: string,
    @Body() dto: EnisaNotificationDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.enisaService.advanceNotification(
      vulnId,
      organizationId,
      dto.stage,
    );
  }

  @Get(':id/vulnerabilities/:vulnId/enisa/timeline')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get ENISA notification timeline for a vulnerability' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiParam({ name: 'vulnId', description: 'Vulnerability ID' })
  @ApiResponse({ status: 200, description: 'ENISA timeline with deadlines' })
  async getEnisaTimeline(
    @Param('vulnId') vulnId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.enisaService.getTimeline(vulnId, organizationId);
  }

  // --- Export Report ---

  @Post(':id/export-report')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Export CRA compliance report as PDF' })
  @ApiParam({ name: 'id', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'PDF report' })
  async exportReport(
    @Param('id') productId: string,
    @OrganizationId() organizationId: string,
    @Res() res: Response,
  ) {
    const product = await this.productsService.findById(
      productId,
      organizationId,
    );
    const sboms = await this.productsService.findSbomsByProduct(
      productId,
      organizationId,
    );
    const vulnerabilities =
      await this.vulnerabilitiesService.findByProduct(
        productId,
        organizationId,
      );
    const securityUpdates =
      await this.productsService.getSecurityUpdates(
        productId,
        organizationId,
      );
    const { checklist } =
      await this.productsService.getComplianceChecklist(
        productId,
        organizationId,
      );

    const pdfBuffer = await this.productPdfGenerator.generate(
      product as any,
      sboms as any,
      vulnerabilities as any,
      securityUpdates as any,
      checklist as any,
    );

    const filename = `CRA-Report-${product.name.replace(/[^a-zA-Z0-9]/g, '_')}-${new Date().toISOString().split('T')[0]}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.send(pdfBuffer);
  }
}
