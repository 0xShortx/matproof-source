import { getLogoDev } from '../../logo-dev';
/**
 * OPA / Rego (Conftest) Integration Manifest
 *
 * Compliance-as-Code provider. Customers run Open Policy Agent / Conftest
 * checks against their own IaC (Terraform plans, Kubernetes manifests, etc.)
 * in their own CI, then POST the JSON results to a per-org webhook. Each
 * Rego `deny` becomes an IntegrationPlatformFinding, with the `control_id`
 * metadata from the policy preserved in `rawPayload` for downstream linkage
 * to Matproof Controls.
 *
 * Reference repo: https://github.com/0xShortx/matproof-rego
 */

import type { IntegrationManifest } from '../../types';
import { opaRegoHandler } from './handler';

export const opaRegoManifest: IntegrationManifest = {
  id: 'opa-rego',
  name: 'OPA / Rego (Conftest)',
  description:
    'Compliance-as-Code. Run Open Policy Agent / Conftest checks in your CI and stream failures into Matproof as compliance findings linked to your controls.',
  category: 'Development',
  // Open Policy Agent's foundation site. logo-dev resolves it to OPA's mark.
  logoUrl: getLogoDev('openpolicyagent.org'),
  docsUrl: 'https://docs.matproof.com/integrations/opa-rego',

  // No outbound API calls — Matproof never reaches into the customer's CI.
  // The connection is purely an inbound webhook target.
  auth: {
    type: 'custom',
    config: {
      description:
        'No credentials required. After connecting, Matproof returns a webhook URL and signing secret — store both as CI secrets and use them in your Conftest workflow.',
      credentialFields: [],
      setupInstructions: `**One-time setup**

1. Connect this integration. Matproof returns a webhook URL and a HMAC signing secret (shown **once** — store both as repository secrets in your CI provider).
2. In your CI pipeline, run \`conftest test --output=json\` on your Terraform plan / Kubernetes manifests.
3. POST the JSON output to the webhook URL with header \`X-Matproof-Signature: sha256=<HMAC>\` where the HMAC is computed over the raw request body using the signing secret.

A copy-paste reference workflow (GitHub Actions + bash helper) is available at https://github.com/0xShortx/matproof-rego.

**Mapping Rego rules to Matproof controls**

Add a \`metadata\` block to your deny rules so each failure carries a \`control_id\` (and optional \`framework\`, \`severity\`, \`remediation\`). Those fields are preserved on every finding and used to link results back to the right control:

\`\`\`rego
# METADATA
# title: SC-28 - Encryption at rest
# custom:
#   control_id: iso27001:a-8-24
#   framework: iso27001
#   severity: high
#   remediation: "Set encryption.default_kms_key_name on the bucket."
deny[msg] { ... }
\`\`\``,
    },
  },

  capabilities: ['webhook'],

  webhook: {
    path: 'opa-rego',
    events: ['conftest.results'],
    secretHeader: 'X-Matproof-Signature',
    signatureAlgorithm: 'sha256',
  },

  handler: opaRegoHandler,

  // One CI project = one connection. Customers with multiple repos can mint
  // multiple connections so each has an independently rotatable secret.
  supportsMultipleConnections: true,

  isActive: true,
};

export default opaRegoManifest;
export * from './types';
export { opaRegoHandler } from './handler';
