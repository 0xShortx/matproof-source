/**
 * Jira Integration Manifest
 *
 * Connects to Jira Cloud to monitor project workflows,
 * issue tracking, and development practices.
 * Uses Basic Auth with email + API token.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { projectPermissionsCheck } from './checks';

export const jiraManifest: IntegrationManifest = {
  id: 'jira',
  name: 'Jira',
  description:
    'Connect Jira to monitor project workflows, issue tracking, and development practices.',
  category: 'Development',
  logoUrl: getLogoDev('atlassian.com'),
  docsUrl: 'https://developer.atlassian.com/cloud/jira/platform/rest/v3/',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      in: 'header',
      name: 'Authorization',
      prefix: 'Basic ',
    },
  },

  baseUrl: 'https://api.atlassian.com',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  credentialFields: [
    {
      id: 'instanceUrl',
      label: 'Instance URL',
      type: 'url',
      placeholder: 'https://your-domain.atlassian.net',
      helpText: 'Your Jira Cloud instance URL (e.g. https://your-domain.atlassian.net)',
      required: true,
    },
    {
      id: 'email',
      label: 'Email',
      type: 'text',
      placeholder: 'you@company.com',
      helpText: 'The email address associated with your Atlassian account',
      required: true,
    },
    {
      id: 'apiToken',
      label: 'API Token',
      type: 'password',
      placeholder: '',
      helpText:
        'Create an API token at https://id.atlassian.com/manage-profile/security/api-tokens',
      required: true,
    },
  ],

  capabilities: ['checks'],
  checks: [projectPermissionsCheck],
};

export default jiraManifest;

// Re-export types for external use
export * from './types';
