import { getIntegrationHandler } from '../factory';
import { Logo } from './assets/logo';

const wandbHandler = getIntegrationHandler('wandb');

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
  name: 'Weights & Biases',
  id: 'wandb',
  active: true,
  logo: Logo,
  short_description:
    'Connect W&B to track training runs and detect EU AI Act systemic-risk thresholds (10^25 FLOPs).',
  guide_url: 'https://matproof.com/docs/integrations/wandb',
  description:
    'Matproof reads your W&B entity to inventory training runs, estimates training compute (FLOPs) from runtime + GPU type, and flags models that may meet the EU AI Act Article 51(1) systemic-risk threshold.',
  images: [],
  settings: [
    {
      id: 'api_key',
      label: 'W&B API key',
      description: 'Find at wandb.ai/settings → API keys.',
      type: 'text',
      required: true,
      value: '',
    },
    {
      id: 'entity',
      label: 'W&B entity',
      description: 'Your W&B team or user name.',
      type: 'text',
      required: true,
      value: '',
    },
  ],
  category: 'AI',
  sync: true,
  fetch: wandbHandler?.fetch,
};

export default config;
