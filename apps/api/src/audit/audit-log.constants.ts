import { AuditLogEntityType, CommentEntityType } from '@matproof/db';

export const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export const SENSITIVE_KEYS = new Set([
  'password',
  'secret',
  'token',
  'apiKey',
  'api_key',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'authorization',
  'credential',
  'credentials',
  'privateKey',
  'private_key',
]);

/**
 * Fallback pattern for credential-ish field names the exact-match set misses
 * (e.g. `clientSecret`, `secretAccessKey`, `githubToken`). Matched
 * case-insensitively against key names in the audited body, so a new
 * credential field is redacted without having to enumerate every name.
 *
 * Exists because POST /v1/integrations/oauth-apps takes `clientSecret` as a
 * top-level body field: the exact-match set holds 'secret' but not
 * 'clientSecret', so the customer's OAuth secret was written verbatim into
 * AuditLog.data — readable by any role with `app:read`, including the auditor
 * role that is deliberately denied the credential itself.
 */
export const SENSITIVE_KEY_PATTERN =
  /secret|password|passphrase|credential|token|api[_-]?key|private[_-]?key|totp|access[_-]?key/i;

export const RESOURCE_TO_ENTITY_TYPE: Record<
  string,
  AuditLogEntityType | null
> = {
  organization: AuditLogEntityType.organization,
  member: AuditLogEntityType.people,
  invitation: AuditLogEntityType.people,
  control: AuditLogEntityType.control,
  evidence: AuditLogEntityType.task,
  policy: AuditLogEntityType.policy,
  risk: AuditLogEntityType.risk,
  vendor: AuditLogEntityType.vendor,
  task: AuditLogEntityType.task,
  framework: AuditLogEntityType.framework,
  finding: AuditLogEntityType.finding,
  integration: AuditLogEntityType.integration,
  portal: AuditLogEntityType.trust,
  trust: AuditLogEntityType.trust,
  app: AuditLogEntityType.organization,
  questionnaire: AuditLogEntityType.organization,
  audit: null,
};

export const RESOURCE_TO_PRISMA_MODEL: Record<string, string> = {
  policy: 'policy',
  vendor: 'vendor',
  risk: 'risk',
  control: 'control',
  finding: 'finding',
  organization: 'organization',
  member: 'member',
  framework: 'frameworkInstance',
  task: 'taskItem',
  portal: 'trust',
};

export const COMMENT_ENTITY_TYPE_MAP: Record<string, AuditLogEntityType> = {
  [CommentEntityType.task]: AuditLogEntityType.task,
  [CommentEntityType.vendor]: AuditLogEntityType.vendor,
  [CommentEntityType.risk]: AuditLogEntityType.risk,
  [CommentEntityType.policy]: AuditLogEntityType.policy,
};

// Fields that reference the member table and should be resolved to user names.
// Key = request body field name, value = display label in audit log.
export const MEMBER_REF_FIELDS: Record<string, string> = {
  assigneeId: 'assignee',
  approverId: 'approver',
};
