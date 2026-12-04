import { getIntegrationHandler } from '../factory';
import { Logo } from './assets/logo';

const hfHandler = getIntegrationHandler('huggingface');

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
  name: 'HuggingFace',
  id: 'huggingface',
  active: true,
  logo: Logo,
  short_description:
    'Connect HuggingFace to track your hosted models as AI systems and pull model cards as Annex XI evidence.',
  guide_url: 'https://matproof.com/docs/integrations/huggingface',
  description:
    'Matproof reads your HuggingFace organization to inventory hosted models, pulls model cards (which feed Annex XI tech-doc evidence), and surfaces training-data summaries for GPAI compliance.',
  images: [],
  settings: [
    {
      id: 'api_token',
      label: 'HuggingFace API token',
      description:
        'Create at huggingface.co/settings/tokens with at least read access. Use a fine-grained token scoped to your org for production.',
      type: 'text',
      required: true,
      value: '',
    },
    {
      id: 'organization',
      label: 'HuggingFace organization (or username)',
      description:
        'The namespace to inventory models from, e.g. "your-org" or your username for personal models.',
      type: 'text',
      required: true,
      value: '',
    },
  ],
  category: 'AI',
  sync: true,
  fetch: hfHandler?.fetch,
};

export default config;
