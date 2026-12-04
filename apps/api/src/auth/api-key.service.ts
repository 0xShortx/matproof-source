import { Injectable, Logger } from '@nestjs/common';
import { db } from '@matproof/db';
import { createHash } from 'node:crypto';

@Injectable()
export class ApiKeyService {
  private readonly logger = new Logger(ApiKeyService.name);

  /**
   * Hash an API key for comparison
   * @param apiKey The API key to hash
   * @param salt Optional salt to use for hashing
   * @returns The hashed API key
   */
  private hashApiKey(apiKey: string, salt?: string): string {
    if (salt) {
      // If salt is provided, use it for hashing
      return createHash('sha256')
        .update(apiKey + salt)
        .digest('hex');
    }
    // For backward compatibility, hash without salt
    return createHash('sha256').update(apiKey).digest('hex');
  }

  /**
   * Extract API key from request headers
   * @param apiKeyHeader X-API-Key header value
   * @returns The API key if found, null otherwise
   */
  extractApiKey(apiKeyHeader?: string): string | null {
    // Check if it's an X-API-Key header
    if (apiKeyHeader) {
      return apiKeyHeader;
    }

    return null;
  }

  /**
   * Validate an API key and return the organization ID and scopes
   * @param apiKey The API key to validate
   * @returns Object with organizationId and scopes if valid, null otherwise
   */
  async validateApiKey(apiKey: string): Promise<string | null> {
    const result = await this.validateApiKeyFull(apiKey);
    return result?.organizationId ?? null;
  }

  /**
   * Full API key validation returning organization ID, scopes, and key prefix info.
   * Uses keyPrefix for O(1) indexed lookup when available.
   */
  async validateApiKeyFull(apiKey: string): Promise<{
    organizationId: string;
    scopes: string[];
  } | null> {
    if (!apiKey) {
      return null;
    }

    try {
      if (typeof db.apiKey === 'undefined') {
        this.logger.error(
          'ApiKey model not found. Make sure to run migrations.',
        );
        return null;
      }

      const now = new Date();

      // Extract prefix for indexed lookup (first 8 chars)
      const prefix = apiKey.substring(0, 8);

      // Try indexed lookup first (keys with keyPrefix set)
      let apiKeyRecords = await db.apiKey.findMany({
        where: {
          keyPrefix: prefix,
          isActive: true,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: now } },
          ],
        },
        select: {
          id: true,
          key: true,
          salt: true,
          keyPrefix: true,
          scopes: true,
          organizationId: true,
          expiresAt: true,
        },
      });

      // Fallback: scan legacy keys without prefix
      if (apiKeyRecords.length === 0) {
        apiKeyRecords = await db.apiKey.findMany({
          where: {
            keyPrefix: null,
            isActive: true,
            OR: [
              { expiresAt: null },
              { expiresAt: { gt: now } },
            ],
          },
          select: {
            id: true,
            key: true,
            salt: true,
            keyPrefix: true,
            scopes: true,
            organizationId: true,
            expiresAt: true,
          },
        });
      }

      // Find the matching API key by hashing with each record's salt
      const matchingRecord = apiKeyRecords.find((record) => {
        const hashedKey = record.salt
          ? this.hashApiKey(apiKey, record.salt)
          : this.hashApiKey(apiKey);

        return hashedKey === record.key;
      });

      if (!matchingRecord) {
        this.logger.warn('Invalid API key attempted');
        return null;
      }

      // Update lastUsedAt and backfill keyPrefix if missing
      const updateData: Record<string, unknown> = {
        lastUsedAt: now,
      };
      if (!matchingRecord.keyPrefix) {
        updateData.keyPrefix = prefix;
      }

      await db.apiKey.update({
        where: { id: matchingRecord.id },
        data: updateData,
      });

      this.logger.log(
        `Valid API key used for organization: ${matchingRecord.organizationId}`,
      );

      return {
        organizationId: matchingRecord.organizationId,
        scopes: matchingRecord.scopes ?? [],
      };
    } catch (error) {
      this.logger.error('Error validating API key:', error);
      return null;
    }
  }
}
