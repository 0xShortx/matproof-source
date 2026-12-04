import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { azureCredentialFields, azureSetupInstructions } from './credentials';

export const azureManifest: IntegrationManifest = {
  id: 'azure',
  name: 'Microsoft Azure',
  description: 'Monitor alerting configurations in Microsoft Azure',
  category: 'Cloud',
  logoUrl: getLogoDev('azure.com'),
  docsUrl: 'https://docs.microsoft.com/en-us/azure/defender-for-cloud/',
  isActive: true,

  auth: {
    type: 'custom',
    config: {
      description: 'Azure Service Principal - secure application access',
      credentialFields: azureCredentialFields,
      setupInstructions: azureSetupInstructions,
    },
  },

  baseUrl: 'https://management.azure.com',

  capabilities: ['checks'],

  checks: [],
};
