export const AVAILABLE_MODELS = [
  { id: 'openai/gpt-5-mini', name: 'GPT-5 mini' },
  { id: 'openai/gpt-5', name: 'GPT-5' },
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o mini' },
  { id: 'openai/gpt-4o', name: 'GPT-4o' },
] as const;

export const DEFAULT_MODEL_ID = 'openai/gpt-5-mini';

/**
 * Convert a model id (e.g. "openai/gpt-5-mini") to the bare OpenAI name
 * (e.g. "gpt-5-mini") that @ai-sdk/openai expects.
 */
export function toOpenAIModelName(modelId: string): string {
  return modelId.startsWith('openai/') ? modelId.slice('openai/'.length) : modelId;
}
