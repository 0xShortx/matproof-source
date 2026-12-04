import { z } from 'zod';
import { SCALEWAY_REGIONS } from './types';

/**
 * Scaleway credential form fields.
 * Shown when a customer connects their Scaleway organization.
 */
export const scalewayCredentialFields = [
  {
    id: 'connectionName',
    label: 'Connection Name',
    type: 'text' as const,
    required: true,
    placeholder: 'Production Organization',
    helpText: 'A friendly name to identify this Scaleway organization',
  },
  {
    id: 'accessKeyId',
    label: 'API Access Key ID',
    type: 'text' as const,
    required: true,
    placeholder: 'SCWXXXXXXXXXXXXXXXXX',
    helpText: 'Scaleway IAM API key — starts with "SCW"',
  },
  {
    id: 'secretKey',
    label: 'API Secret Key',
    type: 'password' as const,
    required: true,
    placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    helpText: 'Scaleway IAM secret key (UUID). Used as the X-Auth-Token header.',
  },
  {
    id: 'organizationId',
    label: 'Organization ID',
    type: 'text' as const,
    required: true,
    placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    helpText: 'Scaleway Organization UUID — found in Console under "Organization Dashboard"',
  },
  {
    id: 'projectIds',
    label: 'Projects',
    type: 'multi-select' as const,
    required: false,
    placeholder: 'Leave empty to scan all projects',
    helpText:
      'Select which projects to scan. Leave empty to scan every project the IAM key has access to.',
    // Options populated dynamically after credentials are validated.
    options: [],
  },
  {
    id: 'regions',
    label: 'Regions',
    type: 'multi-select' as const,
    required: true,
    placeholder: 'Select one or more regions…',
    helpText: 'Select regions to scan.',
    options: [
      { value: 'fr-par', label: 'fr-par (Paris)' },
      { value: 'nl-ams', label: 'nl-ams (Amsterdam)' },
      { value: 'pl-waw', label: 'pl-waw (Warsaw)' },
    ],
  },
];

/**
 * Runtime validation for saved credentials.
 * Checked on save and before each scan.
 */
export const scalewayCredentialSchema = z.object({
  connectionName: z.string().min(1, 'Connection name is required'),
  accessKeyId: z
    .string()
    .regex(/^SCW[A-Z0-9]{17}$/, 'Must be a valid Scaleway access key (SCW followed by 17 chars)'),
  secretKey: z
    .string()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      'Must be a valid Scaleway secret key (UUID format)',
    ),
  organizationId: z
    .string()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      'Must be a valid organization ID (UUID format)',
    ),
  projectIds: z.array(z.string().uuid()).optional().default([]),
  regions: z
    .array(z.enum(SCALEWAY_REGIONS as [string, ...string[]]))
    .min(1, 'Select at least one region'),
});

export type ScalewayCredentials = z.infer<typeof scalewayCredentialSchema>;

/**
 * Minimal IAM permissions needed for Matproof to run compliance checks.
 * Customer creates an IAM application with a "Matproof Compliance Read-Only" policy
 * bundling these permission sets.
 *
 * Note: Scaleway groups permissions into pre-built "permission sets" rather than
 * granular actions. The full list covers every read-only surface our 45 checks need.
 */
export const scalewayRecommendedPermissionSets = [
  // IAM
  'IAMReadOnly',
  'IAMPolicyReadOnly',
  // VPC + Instances
  'VPCReadOnly',
  'InstancesReadOnly',
  // Managed DB
  'RelationalDatabasesReadOnly',
  'DocumentDBReadOnly',
  // Object Storage
  'ObjectStorageFullAccess', // read-only set not exposed for bucket ACL introspection
  // Audit logging
  'CockpitReadOnly',
  // Kubernetes
  'KubernetesReadOnly',
  // KMS + Secrets
  'KeyManagerReadOnly',
  'SecretManagerReadOnly',
  // Org / billing
  'BillingReadOnly',
  'OrganizationReadOnly',
] as const;

/**
 * Customer-facing setup instructions (markdown).
 * Rendered in the connection dialog.
 */
export const scalewaySetupInstructions = `## Quick Setup

### 1. Create a Scaleway IAM Application
Console → IAM → **Applications** → **Create application**

Name it something like \`matproof-compliance\`.

### 2. Create a Policy for the Application
IAM → **Policies** → **Create policy**

- **Target:** the application you just created
- **Scope:** \`Access to resources in selected projects\` (pick every project you want Matproof to scan)
- **Permission sets:** add the following read-only sets:

\`\`\`
IAMReadOnly
IAMPolicyReadOnly
VPCReadOnly
InstancesReadOnly
RelationalDatabasesReadOnly
DocumentDBReadOnly
ObjectStorageFullAccess
CockpitReadOnly
KubernetesReadOnly
KeyManagerReadOnly
SecretManagerReadOnly
BillingReadOnly
OrganizationReadOnly
\`\`\`

### 3. Generate an API Key for the Application
IAM → **API keys** → **Generate API key**

- **Bearer:** the application
- **Description:** \`Matproof Compliance Scanner\`
- Copy the **Access Key ID** (starts with \`SCW\`) and the **Secret Key** (UUID)

> ⚠️ The secret key is shown once. Save it before closing the dialog.

### 4. Find Your Organization ID
Console → **Organization Dashboard** → top-right dropdown → \`Organization ID\`

### 5. Paste the credentials here
Paste the Access Key ID, Secret Key, and Organization ID into the fields on the left.
Select the regions and projects you want to scan, and save.

Matproof will run a first compliance scan within a few minutes.
`;
