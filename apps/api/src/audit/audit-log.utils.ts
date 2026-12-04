import { AuditLogEntityType } from '@matproof/db';
import { AuthenticatedRequest } from '../auth/types';
import {
  COMMENT_ENTITY_TYPE_MAP,
  MEMBER_REF_FIELDS,
  SENSITIVE_KEY_PATTERN,
  SENSITIVE_KEYS,
} from './audit-log.constants';

export type AuditContextOverride = {
  entityType: AuditLogEntityType;
  entityId: string;
  description: string;
};

export type ChangesRecord = Record<
  string,
  { previous: unknown; current: unknown }
>;

export type RelationMappingResult = {
  changes: ChangesRecord;
  description: string;
};

export function extractCommentContext(
  path: string,
  method: string,
  requestBody: Record<string, unknown> | undefined,
): AuditContextOverride | null {
  if (!path.includes('/comments')) return null;

  if (method === 'POST' && requestBody) {
    const bodyEntityType = requestBody.entityType as string | undefined;
    const bodyEntityId = requestBody.entityId as string | undefined;
    if (bodyEntityType && bodyEntityId) {
      const mappedType = COMMENT_ENTITY_TYPE_MAP[bodyEntityType];
      if (mappedType) {
        return {
          entityType: mappedType,
          entityId: bodyEntityId,
          description: `Commented on ${bodyEntityType}`,
        };
      }
    }
  }

  if (method === 'DELETE') {
    return {
      entityType: null as unknown as AuditLogEntityType,
      entityId: null as unknown as string,
      description: 'Deleted comment',
    };
  }

  return null;
}

/**
 * Detects download/export GET endpoints and returns a human-readable
 * description. Returns null for non-download endpoints.
 */
export function extractDownloadDescription(
  path: string,
  method: string,
): string | null {
  if (method !== 'GET') return null;

  const pathWithoutQuery = path.split('?')[0];

  if (/\/pdf\/signed-url\/?$/.test(pathWithoutQuery))
    return 'Downloaded policy PDF';
  if (/\/download-all\/?$/.test(pathWithoutQuery))
    return 'Downloaded all policies PDF';
  if (/\/evidence\/automation\/[^/]+\/pdf\/?$/.test(pathWithoutQuery))
    return 'Exported automation evidence PDF';
  if (/\/evidence\/export\/?$/.test(pathWithoutQuery))
    return 'Exported task evidence';
  if (/\/evidence-export\/all\/?$/.test(pathWithoutQuery))
    return 'Exported all organization evidence';

  return null;
}

/**
 * Detects version and approval endpoints and builds a description
 * that includes the version number from the response body.
 */
export function extractVersionDescription(
  path: string,
  method: string,
  responseBody: unknown,
  requestBody?: Record<string, unknown>,
): string | null {
  // Only match policy version paths, not automation version paths
  const isPolicyVersionPath = /\/policies\/[^/]+\/versions(?:\/|$)/.test(path);
  const isApprovalPath = /\/(accept|deny)-changes\/?$/.test(path);

  if (!isPolicyVersionPath && !isApprovalPath) return null;

  const versionNum = extractVersionNumber(responseBody);
  const suffix = versionNum ? ` version ${versionNum}` : '';

  if (/\/accept-changes\/?$/.test(path) && method === 'POST') {
    return `Approved and published policy${suffix}`;
  }

  if (/\/deny-changes\/?$/.test(path) && method === 'POST') {
    return 'Denied policy changes';
  }

  if (/\/versions\/publish\/?$/.test(path) && method === 'POST') {
    return `Published policy${suffix}`;
  }

  if (/\/versions\/[^/]+\/activate\/?$/.test(path) && method === 'POST') {
    return `Activated policy${suffix}`;
  }

  if (
    /\/versions\/[^/]+\/submit-for-approval\/?$/.test(path) &&
    method === 'POST'
  ) {
    return `Submitted policy${suffix} for approval`;
  }

  if (/\/versions\/?$/.test(path) && method === 'POST') {
    return `Created policy${suffix}`;
  }

  if (/\/versions\/[^/]+\/?$/.test(path) && method === 'PATCH') {
    return `Updated policy${suffix} content`;
  }

  if (/\/versions\/[^/]+\/?$/.test(path) && method === 'DELETE') {
    const deletedVersion = extractDeletedVersionNumber(responseBody);
    const delSuffix = deletedVersion ? ` version ${deletedVersion}` : '';
    return `Deleted policy${delSuffix}`;
  }

  return null;
}

function extractVersionNumber(responseBody: unknown): number | null {
  if (!responseBody || typeof responseBody !== 'object') return null;
  const body = responseBody as Record<string, unknown>;
  if (typeof body.version === 'number') return body.version;
  if (body.data && typeof body.data === 'object') {
    const data = body.data as Record<string, unknown>;
    if (typeof data.version === 'number') return data.version;
  }
  return null;
}

function extractDeletedVersionNumber(responseBody: unknown): number | null {
  if (!responseBody || typeof responseBody !== 'object') return null;
  const body = responseBody as Record<string, unknown>;
  if (typeof body.deletedVersion === 'number') return body.deletedVersion;
  if (body.data && typeof body.data === 'object') {
    const data = body.data as Record<string, unknown>;
    if (typeof data.deletedVersion === 'number') return data.deletedVersion;
  }
  return null;
}

/**
 * Detects policy-specific actions (regenerate, archive/restore) and returns
 * a human-readable description. Returns null for non-matching endpoints.
 */
export function extractPolicyActionDescription(
  path: string,
  method: string,
  requestBody: Record<string, unknown> | undefined,
): string | null {
  if (/\/regenerate\/?$/.test(path) && method === 'POST') {
    return path.includes('/tasks/')
      ? 'Regenerated evidence'
      : 'Regenerated policy';
  }

  if (/\/tasks\/[^/]+\/approve\/?$/.test(path) && method === 'POST') {
    return 'Approved evidence';
  }

  if (/\/tasks\/[^/]+\/reject\/?$/.test(path) && method === 'POST') {
    return 'Rejected evidence';
  }

  if (/\/submit-for-review\/?$/.test(path) && method === 'POST') {
    return 'Submitted evidence for review';
  }

  if (/\/attachments(\/[^/]+)?\/?$/.test(path) && !/(download)/.test(path)) {
    if (method === 'POST') return 'Uploaded attachment';
    if (method === 'DELETE') return 'Deleted attachment';
  }

  if (/\/automations\/[^/]+\/versions\/?$/.test(path) && method === 'POST') {
    const version = requestBody?.version;
    const suffix = typeof version === 'number' ? ` v${version}` : '';
    return `Published custom automation${suffix}`;
  }

  if (
    /\/tasks\/[^/]+\/automations(\/[^/]+)?\/?$/.test(path) &&
    !/(runs|versions)/.test(path)
  ) {
    if (method === 'POST') return 'Created custom automation';
    if (method === 'PATCH') {
      if (requestBody && 'isEnabled' in requestBody) {
        return requestBody.isEnabled
          ? 'Enabled custom automation'
          : 'Disabled custom automation';
      }
      if (requestBody && 'evaluationCriteria' in requestBody) {
        return 'Updated automation evaluation criteria';
      }
      return 'Updated custom automation';
    }
    if (method === 'DELETE') return 'Deleted custom automation';
  }

  if (/\/browserbase\/automations(\/[^/]+)?\/?$/.test(path)) {
    if (method === 'POST') return 'Created browser automation';
    if (method === 'PATCH') return 'Updated browser automation';
    if (method === 'DELETE') return 'Deleted browser automation';
  }

  const pathWithoutQuery = path.split('?')[0];

  if (/\/pdf\/?$/.test(pathWithoutQuery) && method === 'POST') {
    return 'Uploaded policy PDF';
  }

  if (/\/pdf\/?$/.test(pathWithoutQuery) && method === 'DELETE') {
    return 'Deleted policy PDF';
  }

  if (
    method === 'PATCH' &&
    /\/policies\/[^/]+\/?$/.test(pathWithoutQuery) &&
    requestBody &&
    'isArchived' in requestBody
  ) {
    return requestBody.isArchived ? 'Archived policy' : 'Restored policy';
  }

  return null;
}

/**
 * Detects finding-specific actions and builds a description
 * that includes the actor's role (auditor vs platform admin).
 */
export function extractFindingDescription(
  path: string,
  method: string,
  resource: string,
  userRoles?: string[],
): string | null {
  if (resource !== 'finding') return null;

  const isAuditor = userRoles?.includes('auditor');
  const actor = isAuditor ? 'Auditor' : 'Admin';

  switch (method) {
    case 'POST':
      return `${actor} created a finding`;
    case 'PATCH':
    case 'PUT': {
      return `${actor} updated a finding`;
    }
    case 'DELETE':
      return `${actor} deleted a finding`;
    default:
      return null;
  }
}

export function buildDescription(
  _method: string,
  action: string,
  resource: string,
): string {
  switch (action) {
    case 'create':
      return `Created ${resource}`;
    case 'read':
      return `Viewed ${resource}`;
    case 'update':
      return `Updated ${resource}`;
    case 'delete':
      return `Deleted ${resource}`;
    default: {
      const capitalizedAction =
        action.charAt(0).toUpperCase() + action.slice(1);
      return `${capitalizedAction} ${resource}`;
    }
  }
}

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(key) || SENSITIVE_KEY_PATTERN.test(key);
}

function summarizeArrayItem(item: unknown): unknown {
  if (item instanceof Date) return item.toISOString();
  if (item && typeof item === 'object') return '[Object]';
  return item;
}

function sanitizeValue(key: string, value: unknown): unknown {
  if (isSensitiveKey(key)) return '[REDACTED]';
  if (value instanceof Date) return value.toISOString();
  // Arrays used to be logged verbatim, so a secret in a generically-named field
  // inside an array element (`extraFields: [{ label, value }]`, or an email's
  // `attachments: [{ content }]`) bypassed redaction entirely — even though the
  // same field nested in a plain object was hidden. Keep primitive elements
  // (ids, scopes, tags) since those are real audit signal, but summarize object
  // elements the way nested objects already are.
  if (Array.isArray(value)) return value.map(summarizeArrayItem);
  if (value && typeof value === 'object') return '[Object]';
  return value;
}

export function buildChanges(
  body: Record<string, unknown>,
  previousValues: Record<string, unknown> | null,
  memberNames: Record<string, string>,
): ChangesRecord | null {
  const changes: ChangesRecord = {};

  for (const [key, newValue] of Object.entries(body)) {
    const previousRaw = previousValues?.[key];

    if (previousValues && String(previousRaw) === String(newValue)) continue;

    const displayLabel = MEMBER_REF_FIELDS[key];
    if (displayLabel) {
      const prevId = previousRaw ? String(previousRaw) : null;
      const newId = newValue ? String(newValue) : null;
      const prevName = prevId ? memberNames[prevId] : null;
      const newName = newId ? memberNames[newId] : null;
      changes[displayLabel] = {
        previous: prevName ? `${prevName} (${prevId})` : 'Unassigned',
        current: newName ? `${newName} (${newId})` : 'Unassigned',
      };
      continue;
    }

    const sanitizedNew = sanitizeValue(key, newValue);
    const sanitizedPrev = previousValues
      ? sanitizeValue(key, previousRaw)
      : null;
    changes[key] = { previous: sanitizedPrev, current: sanitizedNew };
  }

  return Object.keys(changes).length > 0 ? changes : null;
}

export function extractEntityId(
  request: AuthenticatedRequest,
  method: string,
  responseBody: unknown,
): string | null {
  const params = (request as any).params;
  const paramId = params?.id || params?.taskId;
  if (paramId) return paramId;

  if (method === 'POST' && responseBody && typeof responseBody === 'object') {
    const body = responseBody as Record<string, unknown>;
    if (typeof body.id === 'string') return body.id;
    if (body.data && typeof body.data === 'object') {
      const data = body.data as Record<string, unknown>;
      if (typeof data.id === 'string') return data.id;
    }
  }

  return null;
}
