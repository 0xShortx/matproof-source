import { Integration } from '../integrations';

export const aiIntegrations: Integration[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    domain: 'openai.com',
    description:
      'Auto-discover OpenAI models you use as third-party AI systems for EU AI Act inventory.',
    category: 'AI Providers',
    popular: true,
    examplePrompts: [
      'List all OpenAI models accessible to my organization',
      'Add discovered OpenAI models to my AI System inventory',
      'Verify OpenAI API key is still valid',
    ],
    setupHint:
      'Create an API key at platform.openai.com → API Keys. A read-only project key works.',
    credentialFields: [
      {
        id: 'api_key',
        label: 'OpenAI API key',
        type: 'password',
        placeholder: 'sk-...',
        helpText: 'platform.openai.com → API Keys → Create new secret key',
        required: true,
      },
      {
        id: 'organization_id',
        label: 'Organization ID (optional)',
        type: 'text',
        placeholder: 'org-...',
        helpText: 'Scope discovery to a specific OpenAI organization.',
        required: false,
      },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    domain: 'anthropic.com',
    description:
      'Track Claude models you have access to as third-party AI systems for EU AI Act inventory.',
    category: 'AI Providers',
    popular: true,
    examplePrompts: [
      'Check which Claude models my key can access',
      'Add discovered Claude variants to AI System inventory',
    ],
    setupHint: 'Create at console.anthropic.com → Settings → API Keys.',
    credentialFields: [
      {
        id: 'api_key',
        label: 'Anthropic API key',
        type: 'password',
        placeholder: 'sk-ant-...',
        required: true,
      },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    domain: 'mistral.ai',
    description:
      'Auto-discover the Mistral models and agents you use as AI systems for EU AI Act inventory. EU-based provider; fine-tuned models and agents are registered as modified third-party systems.',
    category: 'AI Providers',
    popular: true,
    examplePrompts: [
      'List all Mistral models accessible to my organization',
      'Add discovered Mistral models to my AI System inventory',
      'Show my fine-tuned Mistral models and their base models',
      'List the Mistral agents we operate and the tools they can call',
    ],
    setupHint: 'Create an API key at console.mistral.ai → API Keys.',
    credentialFields: [
      {
        id: 'api_key',
        label: 'Mistral API key',
        type: 'password',
        helpText: 'console.mistral.ai → API Keys → Create new key',
        required: true,
      },
    ],
  },
  {
    id: 'huggingface',
    name: 'HuggingFace',
    domain: 'huggingface.co',
    description:
      'Inventory hosted models, pull model cards as Annex XI tech-doc evidence, surface training data summaries for GPAI compliance.',
    category: 'AI Providers',
    examplePrompts: [
      'List all models hosted under our HuggingFace org',
      'Pull model cards for Annex XI documentation',
    ],
    setupHint:
      'Create a fine-grained read token at huggingface.co/settings/tokens scoped to your org.',
    credentialFields: [
      {
        id: 'api_token',
        label: 'HuggingFace API token',
        type: 'password',
        placeholder: 'hf_...',
        required: true,
      },
      {
        id: 'organization',
        label: 'Organization or username',
        type: 'text',
        placeholder: 'your-org',
        helpText: 'Namespace to inventory models from.',
        required: true,
      },
    ],
  },
  {
    id: 'wandb',
    name: 'Weights & Biases',
    domain: 'wandb.ai',
    description:
      'Track training runs, estimate FLOPs from runtime + GPU type, detect EU AI Act systemic-risk threshold (10^25 FLOPs).',
    category: 'AI Providers',
    examplePrompts: [
      'Sum FLOPs across my W&B projects this quarter',
      'Flag runs that may meet GPAI systemic-risk threshold',
    ],
    setupHint: 'Find your API key at wandb.ai/settings.',
    credentialFields: [
      {
        id: 'api_key',
        label: 'W&B API key',
        type: 'password',
        required: true,
      },
      {
        id: 'entity',
        label: 'W&B entity',
        type: 'text',
        placeholder: 'your-team',
        helpText: 'Your W&B team or user name.',
        required: true,
      },
    ],
  },
];
