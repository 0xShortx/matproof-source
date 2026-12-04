import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { db, hasModule } from '@matproof/db';
import {
  ShadowAiSignalStatus,
  type Prisma,
  type AiRiskCategory,
  type AiSystemExternalSource,
  type AiSystemProviderType,
} from '@matproof/db';
import { tasks } from '@trigger.dev/sdk/v3';
import { getAiTool } from './ai-tools-catalog';
import { runEndpointDiscoveryForOrg } from './endpoint-discovery';
import { ListShadowAiSignalsQueryDto } from './dto/list-shadow-ai-signals.dto';
import { TriageShadowAiSignalDto } from './dto/triage-shadow-ai-signal.dto';

@Injectable()
export class ShadowAiService {
  private readonly logger = new Logger(ShadowAiService.name);

  /** Discovery is the billable capability — fail closed (403) without it. */
  private async assertModule(organizationId: string): Promise<void> {
    if (!(await hasModule(db, organizationId, 'shadow-ai-discovery'))) {
      throw new ForbiddenException(
        'Shadow AI Discovery is not enabled for this organization.',
      );
    }
  }

  async list(organizationId: string, query: ListShadowAiSignalsQueryDto) {
    await this.assertModule(organizationId);

    const where: Prisma.ShadowAiSignalWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.source ? { source: query.source } : {}),
    };

    const signals = await db.shadowAiSignal.findMany({
      where,
      orderBy: [{ status: 'asc' }, { lastSeenAt: 'desc' }],
      include: {
        aiSystem: { select: { id: true, name: true, riskCategory: true } },
        triagedBy: {
          select: { id: true, user: { select: { name: true, email: true } } },
        },
      },
    });

    return { data: signals, total: signals.length };
  }

  private async findSignal(organizationId: string, signalId: string) {
    const signal = await db.shadowAiSignal.findFirst({
      where: { id: signalId, organizationId },
    });
    if (!signal) {
      throw new NotFoundException(
        `Shadow AI signal ${signalId} not found in organization ${organizationId}`,
      );
    }
    return signal;
  }

  /** On-demand endpoint discovery (the daily cron does the same for all orgs). */
  async runDiscoveryNow(organizationId: string) {
    await this.assertModule(organizationId);
    const result = await runEndpointDiscoveryForOrg(db, organizationId);
    this.logger.log(
      `Manual endpoint discovery org=${organizationId}: ${result.toolsFound} tools from ${result.appsClassified} AI apps`,
    );
    return result;
  }

  /**
   * Triage a discovered signal. `sanction` promotes the tool into the AiSystem
   * registry (idempotent on the (org, externalSource, externalId) key) and
   * kicks the existing auto-classification task; prohibit / ignore / reopen
   * just move status.
   */
  async triage(
    organizationId: string,
    signalId: string,
    dto: TriageShadowAiSignalDto,
    memberId: string | undefined,
  ) {
    await this.assertModule(organizationId);
    const signal = await this.findSignal(organizationId, signalId);

    if (dto.action === 'sanction') {
      const tool = getAiTool(signal.toolKey);
      const externalSource: AiSystemExternalSource =
        signal.source === 'device' ? 'shadow_device' : 'shadow_oauth';

      // Upsert the registry entry — idempotent if the same tool was already
      // sanctioned from the other source.
      const aiSystem = await db.aiSystem.upsert({
        where: {
          organizationId_externalSource_externalId: {
            organizationId,
            externalSource,
            externalId: signal.toolKey,
          },
        },
        create: {
          organizationId,
          name: signal.toolLabel,
          provider: tool?.vendor ?? null,
          providerType: (tool?.providerTypeHint ?? 'third_party') as AiSystemProviderType,
          riskCategory: (tool?.riskHint ?? 'not_classified') as AiRiskCategory,
          status: 'draft',
          externalSource,
          externalId: signal.toolKey,
          discoveredAt: new Date(),
        },
        update: { lastSyncedAt: new Date() },
        select: { id: true, name: true, providerType: true },
      });

      const updated = await db.shadowAiSignal.update({
        where: { id: signal.id },
        data: {
          status: ShadowAiSignalStatus.sanctioned,
          aiSystemId: aiSystem.id,
          triagedAt: new Date(),
          ...(memberId ? { triagedById: memberId } : {}),
          ...(dto.note ? { triageNote: dto.note } : {}),
        },
      });

      // Best-effort: let the existing classifier refine risk/Annex-III.
      try {
        await tasks.trigger('ai-system-auto-classify', {
          aiSystemId: aiSystem.id,
          organizationId,
          name: aiSystem.name,
          // The task's payload schema requires a string description (other
          // callers pass ''); a null here fails schema validation and the
          // classification silently never runs.
          description: '',
          purpose: null,
          providerType: aiSystem.providerType,
        });
      } catch (err) {
        this.logger.warn(
          `Could not trigger auto-classify for ${aiSystem.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      this.logger.log(
        `Sanctioned shadow signal ${signal.id} (${signal.toolKey}) → AiSystem ${aiSystem.id}`,
      );
      return updated;
    }

    const statusByAction: Record<string, ShadowAiSignalStatus> = {
      prohibit: ShadowAiSignalStatus.prohibited,
      ignore: ShadowAiSignalStatus.ignored,
      review: ShadowAiSignalStatus.under_review,
      reopen: ShadowAiSignalStatus.discovered,
    };
    const nextStatus = statusByAction[dto.action];
    if (!nextStatus) {
      throw new BadRequestException(`Unknown triage action "${dto.action}".`);
    }

    return db.shadowAiSignal.update({
      where: { id: signal.id },
      data: {
        status: nextStatus,
        triagedAt: new Date(),
        ...(memberId ? { triagedById: memberId } : {}),
        ...(dto.note ? { triageNote: dto.note } : {}),
      },
    });
  }
}
