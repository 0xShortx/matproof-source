import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import {
  scalewayCredentialFields,
  scalewayCredentialSchema,
  scalewaySetupInstructions,
} from './credentials';

/**
 * Scaleway integration.
 *
 * Mirrors the AWS / Azure / GCP pattern — a "Cloud" category integration with
 * `custom` auth. The manifest holds no checks directly; compliance scans are
 * executed by `ScalewaySecurityService` in `apps/api/src/cloud-security/providers`,
 * dispatched by `CloudSecurityService`. Findings flow into the existing cloud
 * findings dashboard and the Findings pillar of the compliance score.
 *
 * `isActive` is false until the full check suite is implemented and QA'd.
 */
export const scalewayManifest: IntegrationManifest = {
  id: 'scaleway',
  name: 'Scaleway',
  description: 'Monitor security configurations and compliance across your Scaleway infrastructure',
  category: 'Cloud',
  logoUrl: getLogoDev('scaleway.com'),
  docsUrl: 'https://www.scaleway.com/en/docs/identity-and-access-management/iam/',
  supportsMultipleConnections: true,
  isActive: true,

  auth: {
    type: 'custom',
    config: {
      description:
        'Scaleway IAM API key (access key + secret key) scoped to a read-only application',
      credentialFields: scalewayCredentialFields,
      validationSchema: scalewayCredentialSchema,
      setupInstructions: scalewaySetupInstructions,
    },
  },

  baseUrl: 'https://api.scaleway.com',

  capabilities: ['checks'],
  checks: [],
};
