import Aws from './aws/config';
import Azure from './azure/config';
import Gcp from './gcp/config';
import GitHub from './github/config';

// AI provider integrations (Phase 3 of EU AI Act plan)
import OpenAI from './openai/config';
import Anthropic from './anthropic/config';
import HuggingFace from './huggingface/config';
import Wandb from './wandb/config';
import Mistral from './mistral/config';

export const integrations = [
  Aws,
  Azure,
  Gcp,
  GitHub,
  OpenAI,
  Anthropic,
  HuggingFace,
  Wandb,
  Mistral,
];

// AI provider discovery helpers used by the AiSystem auto-discovery
// Trigger.dev task. Re-exported here so apps don't need deep imports.
export { listModels as openaiListModels } from './openai/src';
export {
  listModels as mistralListModels,
  listAgents as mistralListAgents,
  agentToolTypes as mistralAgentToolTypes,
  summarizeModels as mistralSummarizeModels,
  canonicalModels as mistralCanonicalModels,
  isFineTuned as mistralIsFineTuned,
  type MistralModel,
  type MistralAgent,
  type MistralCanonicalModel,
} from './mistral/src';
export { KNOWN_ANTHROPIC_MODELS, probeModel as anthropicProbeModel } from './anthropic/src';
export { listOrgModels as hfListOrgModels, getModelCard as hfGetModelCard } from './huggingface/src';
export {
  listProjects as wandbListProjects,
  estimateFlops as wandbEstimateFlops,
  discoverModels as wandbDiscoverModels,
  type WandbModelGroup,
} from './wandb/src';

// Export the integration factory
export { getIntegrationHandler, type IntegrationHandler } from './factory';
export type {
  AWSCredentials,
  AzureCredentials,
  DecryptFunction,
  EncryptedData,
  OpenAICredentials,
  AnthropicCredentials,
  HuggingFaceCredentials,
  WandbCredentials,
  MistralCredentials,
} from './factory';
