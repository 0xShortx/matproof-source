/**
 * HiBob Integration Manifest
 *
 * Phase 1 - API Key Based (Easy to integrate)
 * HiBob (Bob) is a modern HR platform popular with scale-ups.
 * Uses Service User authentication with API token.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const hibobManifest: IntegrationManifest = {
  id: 'hibob',
  name: 'HiBob',
  description: 'Sync employees from HiBob (Bob) - the modern HR platform for dynamic companies',
  category: 'HR & People',
  logoUrl: getLogoDev('hibob.com'),
  docsUrl: 'https://apidocs.hibob.com/reference/getting-started',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      // HiBob uses Basic auth with service user ID and token
      in: 'header',
      name: 'Authorization',
      prefix: 'Basic ',
    },
  },

  baseUrl: 'https://api.hibob.com/v1',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  credentialFields: [
    {
      id: 'serviceUserId',
      label: 'Service User ID',
      type: 'text',
      placeholder: 'Enter your HiBob Service User ID',
      helpText: 'The ID of your service user from HiBob',
      required: true,
    },
    {
      id: 'serviceUserToken',
      label: 'Service User Token',
      type: 'password',
      placeholder: 'Enter your HiBob Service User Token',
      helpText: 'The API token for your service user',
      required: true,
    },
  ],

  capabilities: ['sync'],
  checks: [],
};

export default hibobManifest;
