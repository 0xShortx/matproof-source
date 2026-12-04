import { getIntegrationHandler } from '../factory';
import { Logo } from './assets/logo';

const anthropicHandler = getIntegrationHandler('anthropic');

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
  name: 'Anthropic',
  id: 'anthropic',
  active: true,
  logo: Logo,
  short_description:
    'Connect Anthropic to track Claude models as third-party AI systems for EU AI Act inventory.',
  guide_url: 'https://matproof.com/docs/integrations/anthropic',
  description:
    'Matproof verifies Anthropic API access and enumerates known Claude variants you have access to. Each accessible model becomes an AiSystem row with foundation-model risk hydration.',
  images: [],
  settings: [
    {
      id: 'api_key',
      label: 'Anthropic API key',
      description: 'Create at console.anthropic.com → Settings → API Keys.',
      type: 'text',
      required: true,
      value: '',
    },
  ],
  category: 'AI',
  sync: true,
  fetch: anthropicHandler?.fetch,
};

export default config;
