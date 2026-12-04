import { getIntegrationHandler } from '../factory';
import { Logo } from './assets/logo';

const openaiHandler = getIntegrationHandler('openai');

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
  name: 'OpenAI',
  id: 'openai',
  active: true,
  logo: Logo,
  short_description:
    'Connect OpenAI to auto-discover models you use as third-party AI systems for EU AI Act inventory.',
  guide_url: 'https://matproof.com/docs/integrations/openai',
  description:
    'Matproof reads your OpenAI organization to auto-create AiSystem rows for each accessible model. Foundation-model risk hydration (GPAI classification, model card metadata) runs automatically. The same credentials power continuous availability checks.',
  images: [],
  settings: [
    {
      id: 'api_key',
      label: 'OpenAI API key',
      description:
        'Create at platform.openai.com → API Keys. A read-only project key is sufficient.',
      type: 'text',
      required: true,
      value: '',
    },
    {
      id: 'organization_id',
      label: 'OpenAI organization id (optional)',
      description:
        'If your account belongs to multiple organizations, scope to one by providing its id (org-...).',
      type: 'text',
      required: false,
      value: '',
    },
  ],
  category: 'AI',
  sync: true,
  fetch: openaiHandler?.fetch,
};

export default config;
