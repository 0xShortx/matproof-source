/**
 * GitLab Integration Manifest
 *
 * Connects to GitLab (Cloud or self-hosted) to monitor
 * repository security, merge request policies, and CI/CD configuration.
 * Uses Personal Access Token authentication via PRIVATE-TOKEN header.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { branchProtectionCheck, dependencyScanningCheck } from './checks';

export const gitlabManifest: IntegrationManifest = {
  id: 'gitlab',
  name: 'GitLab',
  description:
    'Connect GitLab to monitor repository security, merge request policies, and CI/CD configuration.',
  category: 'Development',
  logoUrl: getLogoDev('gitlab.com'),
  docsUrl: 'https://docs.gitlab.com/ee/api/rest/',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      in: 'header',
      name: 'PRIVATE-TOKEN',
    },
  },

  baseUrl: 'https://gitlab.com/api/v4',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  credentialFields: [
    {
      id: 'instanceUrl',
      label: 'Instance URL',
      type: 'url',
      placeholder: 'https://gitlab.com',
      defaultValue: 'https://gitlab.com',
      helpText:
        'Your GitLab instance URL. Defaults to gitlab.com. For self-hosted GitLab, enter your instance URL.',
      required: false,
    },
    {
      id: 'personalAccessToken',
      label: 'Personal Access Token',
      type: 'password',
      placeholder: '',
      helpText:
        'Create a Personal Access Token in GitLab under User Settings > Access Tokens with the read_api scope',
      required: true,
    },
  ],

  capabilities: ['checks'],
  checks: [branchProtectionCheck, dependencyScanningCheck],
};

export default gitlabManifest;

// Re-export types for external use
export * from './types';
