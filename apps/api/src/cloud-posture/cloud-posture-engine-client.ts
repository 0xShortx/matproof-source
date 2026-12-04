/**
 * Typed client for the external Prowler engine host (matproof-cloud-scanner).
 *
 * Mirrors PentestEngineClient (the Sentinel client) but speaks the engine's
 * non-enveloped contract. Auth: Bearer PROWLER_SHARED_SECRET + X-Tenant-Id.
 * create returns a webhookToken; the engine echoes it on callback and we
 * compare sha256(token) against the stored hash.
 */

import {
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { z } from 'zod';

const createScanResponseSchema = z.object({
  id: z.string(),
  status: z.string(),
  webhookToken: z.string(),
});

const scanStatusResponseSchema = z.object({
  id: z.string(),
  status: z.enum(['running', 'success', 'failed']),
  startedAt: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
});

export type CreateScanResponse = z.infer<typeof createScanResponseSchema>;
export type ScanStatusResponse = z.infer<typeof scanStatusResponseSchema>;

export interface CreateScanPayload {
  provider: 'aws' | 'azure' | 'gcp' | 'kubernetes' | 'm365';
  // Provider-specific credential bag (aws: accessKeyId/secretAccessKey/sessionToken;
  // azure: tenantId/clientId/clientSecret; gcp: serviceAccountKey).
  credentials: Record<string, string>;
  regions: string[];
  frameworks: string[];
  webhookUrl: string;
}

export class CloudPostureEngineClient {
  private readonly logger = new Logger(CloudPostureEngineClient.name);
  private readonly sharedSecret = process.env.PROWLER_SHARED_SECRET;

  /** Resolve the engine base URL. Localhost is the local-dev default, but in
   *  production a missing env is a misconfiguration — fail loud rather than
   *  silently scanning against localhost. */
  private resolveBaseUrl(): string {
    const url = process.env.PROWLER_API_BASE_URL;
    if (url) return url;
    if (process.env.NODE_ENV === 'production') {
      this.logger.error('PROWLER_API_BASE_URL is not configured');
      throw new InternalServerErrorException(
        'Cloud scanner engine URL not configured on server',
      );
    }
    return 'http://127.0.0.1:8080';
  }

  private headers(tenantId: string) {
    if (!this.sharedSecret) {
      this.logger.error('PROWLER_SHARED_SECRET is not configured');
      throw new InternalServerErrorException(
        'Cloud scanner shared secret not configured on server',
      );
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.sharedSecret}`,
      'X-Tenant-Id': tenantId,
    };
  }

  private async requestJson<T>(
    tenantId: string,
    path: string,
    init: RequestInit,
    schema: z.ZodType<T>,
    context: string,
  ): Promise<T> {
    let response: Response;
    const baseUrl = this.resolveBaseUrl();
    try {
      response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: { ...this.headers(tenantId), ...init.headers },
        cache: 'no-store',
      });
    } catch (error) {
      this.logger.error(
        `Transport failure calling cloud scanner ${path}`,
        error instanceof Error ? error.message : String(error),
      );
      throw new HttpException(
        { error: 'Unable to reach cloud security engine' },
        HttpStatus.BAD_GATEWAY,
      );
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      let msg = `Cloud scanner returned ${response.status}`;
      try {
        const parsed = JSON.parse(text) as { detail?: string; error?: string };
        if (parsed.error) msg = parsed.error;
        else if (parsed.detail) msg = parsed.detail;
      } catch {
        if (text) msg = text;
      }
      throw new HttpException({ error: msg }, response.status as HttpStatus);
    }

    const body = await response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(body) as unknown;
    } catch (error) {
      this.logger.error(
        `Unable to parse cloud scanner JSON (${context})`,
        error instanceof Error ? error.message : String(error),
      );
      throw new HttpException(
        { error: 'Invalid response from cloud security engine' },
        HttpStatus.BAD_GATEWAY,
      );
    }

    const validated = schema.safeParse(parsed);
    if (!validated.success) {
      this.logger.error(
        `Cloud scanner response schema validation failed (${context})`,
        validated.error.message,
      );
      throw new HttpException(
        { error: 'Invalid response received from cloud security engine' },
        HttpStatus.BAD_GATEWAY,
      );
    }
    return validated.data;
  }

  async createScan(
    tenantId: string,
    payload: CreateScanPayload,
  ): Promise<CreateScanResponse> {
    return this.requestJson(
      tenantId,
      '/v1/scans',
      { method: 'POST', body: JSON.stringify(payload) },
      createScanResponseSchema,
      'creating cloud scan',
    );
  }

  async getScan(tenantId: string, id: string): Promise<ScanStatusResponse> {
    return this.requestJson(
      tenantId,
      `/v1/scans/${id}`,
      { method: 'GET' },
      scanStatusResponseSchema,
      'fetching cloud scan status',
    );
  }
}
