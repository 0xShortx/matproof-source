import { getIntegrationHandler } from '../factory';
import { Logo } from './assets/logo';

const mistralHandler = getIntegrationHandler('mistral');

const config: {
  name: string;
  id: string;
  active: boolean;
  logo: React.ComponentType;
  short_description: string;
  guide_url: string;
  description: string;
  images: string[];
  settings: {
    id: string;
    label: string;
    description: string;
    type: string;
    required: boolean;
    value: string;
  }[];
  category: string;
  sync: boolean;
  fetch: any;
} = {
  name: 'Mistral AI',
  id: 'mistral',
  active: true,
  logo: Logo,
  short_description:
    'Connect Mistral AI to auto-discover the models you use as third-party AI systems for EU AI Act inventory.',
  guide_url: 'https://matproof.com/docs/integrations/mistral',
  description:
    'Matproof reads the models and agents your Mistral API key can access and creates an AiSystem row for each. Fine-tuned models and agents are registered as modified third-party systems. Foundation-model risk hydration (GPAI classification, EU data-jurisdiction profile) runs automatically. The same credentials power continuous availability checks.',
  images: [],
  settings: [
    {
      id: 'api_key',
      label: 'Mistral API key',
      description:
        'Create at console.mistral.ai → API Keys. Read access to /v1/models and /v1/agents is sufficient.',
      type: 'text',
      required: true,
      value: '',
    },
  ],
  category: 'AI',
  sync: true,
  fetch: mistralHandler?.fetch,
};

export default config;
