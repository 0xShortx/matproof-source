import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { InternalTokenGuard } from '../../auth/internal-token.guard';
import { IntegrationSelfHealService } from '../services/integration-selfheal.service';

/** Parse an optional numeric query param, dropping non-numeric input (no NaN). */
function parseOptionalInt(value?: string): number | undefined {
  if (!value) return undefined;
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Internal-token-gated, read-only self-heal queue (v1). Lets an operator (or the
 * admin console) see the check runs we HELD as `inconclusive` (our-side /
 * transient failures, never shown to the customer as red) and the OAuth connect
 * errors the frontend captured — without a database tunnel and without
 * impersonating a customer's organization.
 *
 * v1 stops at the reads. The upstream `test` / `rerun` / `reveal` candidate-code
 * loop requires a dynamic-integration substrate this fork does not have (v2).
 */
@ApiExcludeController()
@Controller({ path: 'internal/integration-selfheal', version: '1' })
@UseGuards(InternalTokenGuard)
export class InternalIntegrationDebugController {
  constructor(private readonly selfHeal: IntegrationSelfHealService) {}

  /**
   * The self-heal work queue: check runs HELD as inconclusive. Filter by
   * provider / org. Only runs whose latest run for the (connection, check) is
   * still inconclusive are returned (recovered holds drop off).
   */
  @Get('inconclusive-runs')
  async listInconclusiveRuns(
    @Query('providerSlug') providerSlug?: string,
    @Query('organizationId') organizationId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.selfHeal.listInconclusiveRuns({
      providerSlug,
      organizationId,
      limit: parseOptionalInt(limit),
    });
  }

  /**
   * Recently captured OAuth connect errors (recorded by the frontend on a failed
   * connect). Diagnose "the integration won't connect" — the provider's exact
   * error is here instead of lost.
   */
  @Get('oauth-errors')
  async listOAuthErrors(
    @Query('organizationId') organizationId?: string,
    @Query('providerSlug') providerSlug?: string,
    @Query('limit') limit?: string,
  ) {
    return this.selfHeal.listOAuthErrors({
      organizationId,
      providerSlug,
      limit: parseOptionalInt(limit),
    });
  }
}
