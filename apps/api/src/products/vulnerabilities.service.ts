import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { db } from '@matproof/db';
import { UpdateVulnerabilityDto } from './dto/update-vulnerability.dto';

interface OsvQuery {
  package: { name: string; ecosystem: string };
  version: string;
}

interface OsvVulnerability {
  id: string;
  summary?: string;
  details?: string;
  severity?: Array<{ type: string; score: string }>;
  affected?: Array<{
    package?: { name: string; ecosystem: string };
    ranges?: Array<{
      events: Array<{ introduced?: string; fixed?: string }>;
    }>;
  }>;
}

interface OsvBatchResult {
  results: Array<{
    vulns?: OsvVulnerability[];
  }>;
}

interface SbomComponent {
  name: string;
  version: string;
}

@Injectable()
export class VulnerabilitiesService {
  private readonly logger = new Logger(VulnerabilitiesService.name);

  async findByProduct(productId: string, organizationId: string) {
    try {
      const product = await db.product.findFirst({
        where: { id: productId, organizationId },
      });

      if (!product) {
        throw new NotFoundException(
          `Product with ID ${productId} not found in organization ${organizationId}`,
        );
      }

      const vulnerabilities = await db.productVulnerability.findMany({
        where: { productId, organizationId },
        orderBy: { createdAt: 'desc' },
      });

      this.logger.log(
        `Retrieved ${vulnerabilities.length} vulnerabilities for product ${productId}`,
      );
      return vulnerabilities;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to retrieve vulnerabilities for product ${productId}:`,
        error,
      );
      throw error;
    }
  }

  async scanProduct(productId: string, organizationId: string) {
    try {
      const product = await db.product.findFirst({
        where: { id: productId, organizationId },
      });

      if (!product) {
        throw new NotFoundException(
          `Product with ID ${productId} not found in organization ${organizationId}`,
        );
      }

      // Get the latest SBOM for this product
      const latestSbom = await db.sbom.findFirst({
        where: { productId, organizationId },
        orderBy: { uploadedAt: 'desc' },
      });

      if (!latestSbom || !latestSbom.rawData) {
        throw new NotFoundException(
          `No SBOM found for product ${productId}. Upload an SBOM first.`,
        );
      }

      // Parse components from SBOM
      const components = this.extractComponents(latestSbom.rawData as any);

      if (components.length === 0) {
        return {
          scannedComponents: 0,
          newVulnerabilities: 0,
          updatedVulnerabilities: 0,
          totalVulnerabilities: 0,
          message: 'No components found in SBOM to scan.',
        };
      }

      // Batch query OSV.dev (max 1000 queries per batch)
      const batchSize = 1000;
      let allVulns: Array<{
        component: SbomComponent;
        vulns: OsvVulnerability[];
      }> = [];

      for (let i = 0; i < components.length; i += batchSize) {
        const batch = components.slice(i, i + batchSize);
        const queries: OsvQuery[] = batch.map((c) => ({
          package: { name: c.name, ecosystem: 'npm' },
          version: c.version,
        }));

        const response = await fetch(
          'https://api.osv.dev/v1/querybatch',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ queries }),
          },
        );

        if (!response.ok) {
          this.logger.error(
            `OSV.dev API returned ${response.status}: ${response.statusText}`,
          );
          throw new Error(
            `OSV.dev API error: ${response.status} ${response.statusText}`,
          );
        }

        const data: OsvBatchResult = await response.json();

        for (let j = 0; j < data.results.length; j++) {
          const result = data.results[j];
          if (result.vulns && result.vulns.length > 0) {
            allVulns.push({
              component: batch[j],
              vulns: result.vulns,
            });
          }
        }
      }

      // Upsert vulnerabilities
      let newCount = 0;
      let updatedCount = 0;

      for (const { component, vulns } of allVulns) {
        for (const vuln of vulns) {
          const severity = this.mapOsvSeverity(vuln);
          const cvssScore = this.extractCvssScore(vuln);
          const fixedVersion = this.extractFixedVersion(vuln);

          const existing = await db.productVulnerability.findFirst({
            where: {
              productId,
              organizationId,
              osvId: vuln.id,
              packageName: component.name,
            },
          });

          if (existing) {
            await db.productVulnerability.update({
              where: { id: existing.id },
              data: {
                title: vuln.summary || vuln.id,
                description: vuln.details,
                severity,
                cvssScore,
                fixedInVersion: fixedVersion,
                patchAvailable: !!fixedVersion,
              },
            });
            updatedCount++;
          } else {
            await db.productVulnerability.create({
              data: {
                productId,
                organizationId,
                osvId: vuln.id,
                packageName: component.name,
                packageVersion: component.version,
                title: vuln.summary || vuln.id,
                description: vuln.details,
                severity,
                cvssScore,
                fixedInVersion: fixedVersion,
                patchAvailable: !!fixedVersion,
                publishedAt: new Date(),
                discoveredAt: new Date(),
              },
            });
            newCount++;
          }
        }
      }

      const totalVulnerabilities = await db.productVulnerability.count({
        where: { productId, organizationId },
      });

      this.logger.log(
        `Scan complete for product ${productId}: ${components.length} components, ${newCount} new vulns, ${updatedCount} updated`,
      );

      return {
        scannedComponents: components.length,
        newVulnerabilities: newCount,
        updatedVulnerabilities: updatedCount,
        totalVulnerabilities,
        message: `Scanned ${components.length} components. Found ${newCount} new and updated ${updatedCount} existing vulnerabilities.`,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to scan product ${productId} for vulnerabilities:`,
        error,
      );
      throw error;
    }
  }

  async updateVulnerability(
    vulnId: string,
    organizationId: string,
    dto: UpdateVulnerabilityDto,
  ) {
    try {
      const existing = await db.productVulnerability.findFirst({
        where: { id: vulnId, organizationId },
      });

      if (!existing) {
        throw new NotFoundException(
          `Vulnerability with ID ${vulnId} not found in organization ${organizationId}`,
        );
      }

      const data: any = { ...dto };
      const dateFields = ['enisaReportedAt', 'resolvedAt'];
      for (const field of dateFields) {
        if (data[field]) {
          data[field] = new Date(data[field]);
        }
      }

      const updated = await db.productVulnerability.update({
        where: { id: vulnId },
        data,
      });

      this.logger.log(`Updated vulnerability ${vulnId}`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update vulnerability ${vulnId}:`, error);
      throw error;
    }
  }

  private extractComponents(rawData: any): SbomComponent[] {
    const components: SbomComponent[] = [];

    if (!rawData || typeof rawData !== 'object') {
      return components;
    }

    // CycloneDX format
    if (Array.isArray(rawData.components)) {
      for (const comp of rawData.components) {
        if (comp.name && comp.version) {
          components.push({
            name: comp.name,
            version: comp.version,
          });
        }
      }
    }

    // SPDX format
    if (Array.isArray(rawData.packages)) {
      for (const pkg of rawData.packages) {
        const name = pkg.name || pkg.packageName;
        const version = pkg.versionInfo || pkg.packageVersion;
        if (name && version) {
          components.push({ name, version });
        }
      }
    }

    return components;
  }

  private mapOsvSeverity(
    vuln: OsvVulnerability,
  ): 'critical' | 'high' | 'medium' | 'low' | 'none' | 'unknown' {
    const cvss = this.extractCvssScore(vuln);

    if (cvss === null) return 'unknown';
    if (cvss >= 9.0) return 'critical';
    if (cvss >= 7.0) return 'high';
    if (cvss >= 4.0) return 'medium';
    if (cvss >= 0.1) return 'low';
    return 'none';
  }

  private extractCvssScore(vuln: OsvVulnerability): number | null {
    if (!vuln.severity || vuln.severity.length === 0) return null;

    for (const sev of vuln.severity) {
      if (sev.type === 'CVSS_V3' && sev.score) {
        // OSV returns CVSS vector string; extract base score
        const match = sev.score.match(
          /CVSS:3\.\d\/AV:\w\/AC:\w\/PR:\w\/UI:\w\/S:\w\/C:\w\/I:\w\/A:\w/,
        );
        if (match) {
          // Simple CVSS v3 base score approximation from vector
          // In production you'd use a proper CVSS calculator
          return null;
        }
        // Sometimes OSV provides a plain numeric score
        const numeric = parseFloat(sev.score);
        if (!isNaN(numeric)) return numeric;
      }
    }

    return null;
  }

  private extractFixedVersion(vuln: OsvVulnerability): string | null {
    if (!vuln.affected) return null;

    for (const affected of vuln.affected) {
      if (!affected.ranges) continue;
      for (const range of affected.ranges) {
        for (const event of range.events) {
          if (event.fixed) return event.fixed;
        }
      }
    }

    return null;
  }
}
