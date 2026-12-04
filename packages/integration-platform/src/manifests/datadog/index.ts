/**
 * Datadog Integration Manifest
 *
 * Connects to Datadog to monitor infrastructure, application performance,
 * and security metrics. Uses API Key + Application Key authentication
 * with region selection.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { monitorCoverageCheck } from './checks';

export const datadogManifest: IntegrationManifest = {
  id: 'datadog',
  name: 'Datadog',
  description:
    'Connect Datadog to monitor infrastructure, application performance, and security compliance metrics.',
  category: 'Monitoring',
  logoUrl: getLogoDev('datadoghq.com'),
  docsUrl: 'https://docs.datadoghq.com/api/',
  isActive: true,

  auth: {
    type: 'custom',
    config: {
      description:
        'Datadog API Key + Application Key authentication with region selection',
      credentialFields: [
        {
          id: 'region',
          label: 'Datadog Region',
          type: 'select',
          required: true,
          helpText: 'Select your Datadog site region',
          options: [
            { value: 'us1', label: 'US1 (datadoghq.com)' },
            { value: 'us3', label: 'US3 (us3.datadoghq.com)' },
            { value: 'us5', label: 'US5 (us5.datadoghq.com)' },
            { value: 'eu1', label: 'EU1 (datadoghq.eu)' },
            { value: 'ap1', label: 'AP1 (ap1.datadoghq.com)' },
          ],
        },
        {
          id: 'apiKey',
          label: 'API Key',
          type: 'password',
          required: true,
          placeholder: 'Your Datadog API key',
          helpText: 'From Organization Settings > API Keys',
        },
        {
          id: 'applicationKey',
          label: 'Application Key',
          type: 'password',
          required: true,
          placeholder: 'Your Datadog application key',
          helpText: 'From Organization Settings > Application Keys',
        },
      ],
      setupInstructions: `## Setup\n\n1. Go to Datadog > Organization Settings > API Keys\n2. Create a new API Key\n3. Go to Application Keys and create a new Application Key\n4. Select your Datadog region (visible in your Datadog URL)`,
    },
  },

  baseUrl: '',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  capabilities: ['checks'],
  checks: [monitorCoverageCheck],
};

export default datadogManifest;

// Re-export types for external use
export * from './types';
