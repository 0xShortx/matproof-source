import { decrypt } from '@matproof/app/src/lib/encryption';
import {
  type AnthropicCredentials,
  type HuggingFaceCredentials,
  type MistralCredentials,
  type OpenAICredentials,
  type WandbCredentials,
  KNOWN_ANTHROPIC_MODELS,
  anthropicProbeModel,
  getIntegrationHandler,
  hfListOrgModels,
  mistralAgentToolTypes,
  mistralCanonicalModels,
  mistralIsFineTuned,
  mistralListAgents,
  mistralListModels,
  openaiListModels,
  wandbDiscoverModels,
} from '@matproof/integrations';
import { db } from '@db/server';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { triggerApiTask } from '@/lib/trigger-api-client';
import { z } from 'zod';

/**
 * AI System auto-discovery from a saved AiAgentCredential.
 *
 * Triggered after the integrations directory UI saves a credential for one
 * of OpenAI / Anthropic / HuggingFace / W&B / Mistral. Reads the
 * AiAgentCredential
 * row keyed by (organizationId, integrationId), decrypts each field of
 * encryptedPayload using the same helper that powers AWS/Azure, then calls
 * the provider's model-listing API and upserts AiSystem rows on the
 * (organizationId, externalSource, externalId) unique key.
 *
 * GPAI hydration runs downstream: each newly-created AiSystem fires
 * `ai-system-auto-classify` which uses an LLM to populate riskCategory,
 * GPAI flags, and other compliance metadata.
 */

const TASK_ID = 'ai-system-discover-from-integrations' as const;

const discoveryQueue = queue({
  name: 'ai-system-discover-from-integrations',
  concurrencyLimit: 5,
});

const discoveryPayload = z.object({
  organizationId: z.string(),
  // Provider slug from the integrations catalog (e.g. "openai"). Same
  // string used as IntegrationHandler id and as AiAgentCredential.integrationId.
  integrationId: z.enum(['openai', 'anthropic', 'huggingface', 'wandb', 'mistral']),
});

type DiscoveredModel = {
  externalId: string;
  name: string;
  provider: string;
  /** Optional: pre-computed estimated training compute (Article 51(1)). */
  gpaiEstimatedFlops?: string;
  /** Optional: pre-computed systemic-risk flag based on FLOP threshold. */
  gpaiHasSystemicRisk?: boolean;
  /**
   * Optional: EU AI Act provider type. Defaults to `third_party`. A customer's
   * own fine-tuned model on a provider platform is `modified_third_party`.
   */
  providerType?: 'third_party' | 'modified_third_party';
  /** Optional: free-text description (e.g. an agent's own description). */
  description?: string;
  /** Optional: what the system is for, when the provider states it. */
  purpose?: string;
};

type ProviderSlug = 'openai' | 'anthropic' | 'huggingface' | 'wandb' | 'mistral';

const SUPPORTED_PROVIDERS: ProviderSlug[] = [
  'openai',
  'anthropic',
  'huggingface',
  'wandb',
  'mistral',
];

async function discoverOpenAI(creds: OpenAICredentials): Promise<DiscoveredModel[]> {
  const models = await openaiListModels(creds);
  return models.map((m) => ({ externalId: m.id, name: m.id, provider: 'OpenAI' }));
}

async function discoverAnthropic(creds: AnthropicCredentials): Promise<DiscoveredModel[]> {
  const out: DiscoveredModel[] = [];
  for (const model of KNOWN_ANTHROPIC_MODELS) {
    const probe = await anthropicProbeModel(creds, model);
    if (probe.accessible) {
      out.push({ externalId: model, name: model, provider: 'Anthropic' });
    }
  }
  return out;
}

async function discoverHuggingFace(creds: HuggingFaceCredentials): Promise<DiscoveredModel[]> {
  const models = await hfListOrgModels(creds);
  return models.map((m) => ({ externalId: m.id, name: m.id, provider: 'HuggingFace' }));
}

async function discoverMistral(creds: MistralCredentials): Promise<DiscoveredModel[]> {
  // Archived models cannot be called any more; they are not a live AI system.
  // Fine-tuned models are the customer's own modified models (Art. 25).
  // The API lists every alias as its own row (50 ids = 19 models on a fresh
  // key, verified live 2026-09-08). One AI system per canonical model; the
  // aliases go into `purpose` so the customer can still find them.
  const models = await mistralListModels(creds);
  const out: DiscoveredModel[] = mistralCanonicalModels(
    models.filter((m) => m.archived !== true),
  ).map((c) => {
    const aliases = c.ids.filter((id) => id !== c.id);
    return {
      externalId: c.id,
      name: c.id,
      provider: 'Mistral AI',
      providerType: mistralIsFineTuned(c.model) ? 'modified_third_party' : 'third_party',
      description: c.model.description ?? undefined,
      purpose: aliases.length ? `Also reachable as: ${aliases.join(', ')}` : undefined,
    };
  });

  // Agents (beta API): the customer's own systems built on a Mistral model.
  // `agent:` prefix keeps agent ids apart from model ids in the same
  // externalSource. Unavailable endpoint → no agents, not a failed run.
  try {
    const agents = await mistralListAgents(creds);
    for (const a of agents) {
      const tools = mistralAgentToolTypes(a);
      out.push({
        externalId: `agent:${a.id}`,
        name: a.name || a.id,
        provider: 'Mistral AI',
        providerType: 'modified_third_party',
        description: a.description ?? undefined,
        purpose:
          [a.model ? `Mistral agent on ${a.model}` : 'Mistral agent', tools.length ? `tools: ${tools.join(', ')}` : '']
            .filter(Boolean)
            .join('; ') || undefined,
      });
    }
  } catch (err) {
    logger.warn(`Mistral agents listing unavailable, models only: ${(err as Error).message}`);
  }
  return out;
}

async function discoverWandb(creds: WandbCredentials): Promise<DiscoveredModel[]> {
  // Group W&B training runs by displayName within each project — the typical
  // training pattern (multi-run finetuning of the same human-named model).
  // Cumulative FLOPs across the group decide Article 51(1) systemic-risk
  // classification (>10^25 cumulative training compute).
  const groups = await wandbDiscoverModels(creds);
  return groups.map((g) => ({
    externalId: g.externalId,
    name: g.name,
    provider: 'Weights & Biases',
    // Stored as string; "0" / "<1e25" is a meaningful "no compute logged" signal.
    gpaiEstimatedFlops:
      g.cumulativeFlops > 0 ? g.cumulativeFlops.toExponential(2) : '0',
    gpaiHasSystemicRisk: g.hasSystemicRisk,
  }));
}

export const discoverAiSystemsFromIntegration = schemaTask({
  id: TASK_ID,
  queue: discoveryQueue,
  schema: discoveryPayload,
  retry: { maxAttempts: 3 },
  run: async (payload) => {
    const { organizationId, integrationId } = payload;
    await tags.add([`org:${organizationId}`]);
    const slug = integrationId as ProviderSlug;
    if (!SUPPORTED_PROVIDERS.includes(slug)) {
      logger.info(`integrationId=${slug} is not an AI provider; skipping`);
      return { discovered: 0, upserted: 0 };
    }

    // Read the saved AiAgentCredential (encryptedPayload is a JSON object
    // with each field individually encrypted via CredentialVaultService —
    // same EncryptedData shape that lib/encryption.ts decrypt() consumes).
    const credentialRow = await (db as any).aiAgentCredential.findUnique({
      where: {
        organizationId_integrationId: { organizationId, integrationId },
      },
    });
    if (!credentialRow) {
      logger.warn(`No AiAgentCredential for org=${organizationId} integrationId=${integrationId}`);
      return { discovered: 0, upserted: 0 };
    }

    const handler = getIntegrationHandler(slug);
    if (!handler) {
      logger.error(`No handler registered for ${slug}`);
      return { discovered: 0, upserted: 0 };
    }

    const encryptedPayload = (credentialRow.encryptedPayload ?? {}) as Record<string, unknown>;
    const creds = await handler.processCredentials(encryptedPayload, decrypt);

    let models: DiscoveredModel[];
    switch (slug) {
      case 'openai':
        models = await discoverOpenAI(creds as OpenAICredentials);
        break;
      case 'anthropic':
        models = await discoverAnthropic(creds as AnthropicCredentials);
        break;
      case 'huggingface':
        models = await discoverHuggingFace(creds as HuggingFaceCredentials);
        break;
      case 'wandb':
        models = await discoverWandb(creds as WandbCredentials);
        break;
      case 'mistral':
        models = await discoverMistral(creds as MistralCredentials);
        break;
    }

    logger.info(`Discovered ${models.length} model(s) from ${slug}`);

    const now = new Date();
    let upserted = 0;
    let created = 0;

    for (const model of models) {
      const before = await (db as any).aiSystem.findUnique({
        where: {
          organizationId_externalSource_externalId: {
            organizationId,
            externalSource: slug,
            externalId: model.externalId,
          },
        },
        select: { id: true },
      });

      // For W&B-discovered models, hydrate GPAI fields directly from the
      // FLOP estimate. For other providers, leave those fields for the
      // ai-system-auto-classify LLM task to fill in.
      const gpaiFields =
        model.gpaiEstimatedFlops !== undefined
          ? {
              isGpaiModel: true,
              gpaiEstimatedFlops: model.gpaiEstimatedFlops,
              gpaiHasSystemicRisk: model.gpaiHasSystemicRisk ?? false,
            }
          : {};

      const result = await (db as any).aiSystem.upsert({
        where: {
          organizationId_externalSource_externalId: {
            organizationId,
            externalSource: slug,
            externalId: model.externalId,
          },
        },
        create: {
          organizationId,
          name: model.name,
          provider: model.provider,
          providerType: model.providerType ?? 'third_party',
          ...(model.description ? { description: model.description } : {}),
          ...(model.purpose ? { purpose: model.purpose } : {}),
          externalSource: slug,
          externalId: model.externalId,
          discoveredAt: now,
          lastSyncedAt: now,
          ...gpaiFields,
        },
        update: {
          lastSyncedAt: now,
          // On re-sync, refresh GPAI estimates if we have a new value.
          ...gpaiFields,
        },
      });

      upserted += 1;
      if (!before) {
        created += 1;
        // Fire-and-forget classify — the existing auto-classify task hydrates
        // riskCategory, annexIiiCategory, GPAI fields, etc.
        // Cross-project: ai-system-auto-classify lives in apps/api project.
        await triggerApiTask('ai-system-auto-classify', {
          aiSystemId: result.id,
          organizationId,
          name: result.name,
          description: result.description ?? '',
          purpose: result.purpose ?? null,
          providerType: result.providerType ?? null,
        });
      }
    }

    logger.info(
      `Upserted ${upserted} AiSystem row(s) (${created} new) for org ${organizationId} from ${slug}`,
    );
    return { discovered: models.length, upserted, created };
  },
});
