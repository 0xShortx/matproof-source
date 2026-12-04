'use client';

import { env } from '@/env.mjs';

// Thrown by downloadFile when the API returns 404 because the org has
// no evidence to export. Distinct from a real failure — callers should
// surface this as an empty state, not a red error toast.
export class EvidenceEmptyError extends Error {
  constructor(message = 'No evidence to export') {
    super(message);
    this.name = 'EvidenceEmptyError';
  }
}

// Thrown when the export is too large to stream back on the request. The API
// has queued a background build and will email a link. Like EvidenceEmptyError
// this is a normal outcome, not a failure — callers should say so plainly
// rather than show a red error.
export class EvidenceQueuedError extends Error {
  readonly email?: string;

  constructor(message: string, email?: string) {
    super(message);
    this.name = 'EvidenceQueuedError';
    this.email = email;
  }
}

/**
 * Download evidence PDF for a specific automation
 */
export async function downloadAutomationPDF({
  taskId,
  automationId,
  automationName,
  organizationId,
}: {
  taskId: string;
  automationId: string;
  automationName?: string;
  organizationId: string;
}): Promise<void> {
  const baseUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
  const endpoint = `/v1/tasks/${taskId}/evidence/automation/${automationId}/pdf`;

  await downloadFile(baseUrl + endpoint, organizationId, {
    fallbackBaseName: automationName ? `${automationName}-evidence` : 'automation-evidence',
    fallbackExtension: 'pdf',
  });
}

/**
 * Download evidence ZIP for a task
 */
export async function downloadTaskEvidenceZip({
  taskId,
  taskTitle,
  organizationId,
  includeJson = false,
}: {
  taskId: string;
  taskTitle?: string;
  organizationId: string;
  includeJson?: boolean;
}): Promise<void> {
  const baseUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
  const endpoint = `/v1/tasks/${taskId}/evidence/export?includeJson=${includeJson}`;

  await downloadFile(baseUrl + endpoint, organizationId, {
    fallbackBaseName: taskTitle ? `${taskTitle}-evidence` : 'task-evidence',
    fallbackExtension: 'zip',
  });
}

/**
 * Download all evidence for the organization (auditor only)
 */
export async function downloadAllEvidenceZip({
  organizationName,
  organizationId,
  includeJson = false,
}: {
  organizationName?: string;
  organizationId: string;
  includeJson?: boolean;
}): Promise<void> {
  const baseUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
  const endpoint = `/v1/evidence-export/all?includeJson=${includeJson}`;

  await downloadFile(baseUrl + endpoint, organizationId, {
    fallbackBaseName: organizationName
      ? `${organizationName}-all-evidence`
      : 'all-evidence',
    fallbackExtension: 'zip',
  });
}

/**
 * Download device-agent audit evidence PDF for a framework instance.
 * Renders Tier 2 evidence rows as a per-requirement breakdown.
 */
export async function downloadDeviceAuditEvidencePdf({
  frameworkInstanceId,
  frameworkName,
  organizationId,
}: {
  frameworkInstanceId: string;
  frameworkName?: string;
  organizationId: string;
}): Promise<void> {
  const baseUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
  const endpoint = `/v1/device-agent/audit-evidence/pdf?frameworkInstanceId=${encodeURIComponent(frameworkInstanceId)}`;

  await downloadFile(baseUrl + endpoint, organizationId, {
    fallbackBaseName: frameworkName
      ? `endpoint-evidence-${frameworkName}`
      : 'endpoint-evidence',
    fallbackExtension: 'pdf',
  });
}

/**
 * Internal function to download a file from the API
 */
function sanitizeFilename(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function buildFallbackFilename(baseName: string, extension: string): string {
  const safeBase = sanitizeFilename(baseName) || 'evidence-export';
  const dateSuffix = new Date().toISOString().slice(0, 10);
  return `${safeBase}_${dateSuffix}.${extension}`;
}

async function downloadFile(
  url: string,
  organizationId: string,
  fallback?: { fallbackBaseName: string; fallbackExtension: string },
): Promise<void> {
  const headers: Record<string, string> = {
    'X-Organization-Id': organizationId,
  };

  // JWT is sent automatically via HttpOnly cookie (credentials: 'include')
  const response = await fetch(url, {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  // 202 means the body is JSON describing a queued job, not a file. Reading it
  // as a blob would hand the user a download named ".zip" full of JSON.
  if (response.status === 202) {
    const queued = (await response.json().catch(() => ({}))) as {
      message?: string;
      email?: string;
    };
    throw new EvidenceQueuedError(
      queued.message ??
        'This export is too large to download directly. We will email you a link.',
      queued.email,
    );
  }

  if (!response.ok) {
    const errorText = await response.text();
    // The API returns 404 with `{"message":"No tasks with evidence found",…}`
    // when the org has no evidence rows. That's not a failure — surface it
    // as an empty state so callers can render a friendly message.
    if (response.status === 404) {
      let message: string | undefined;
      try {
        const parsed = JSON.parse(errorText) as { message?: string };
        message = parsed.message;
      } catch {
        // Body wasn't JSON — fall through to generic error below.
      }
      if (message && /no .*evidence/i.test(message)) {
        throw new EvidenceEmptyError(message);
      }
    }
    throw new Error(errorText || `Failed to download: ${response.statusText}`);
  }

  // Get filename from Content-Disposition header
  const contentDisposition = response.headers.get('Content-Disposition');
  let filename = fallback
    ? buildFallbackFilename(fallback.fallbackBaseName, fallback.fallbackExtension)
    : 'evidence-export';
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename="?([^";\n]+)"?/);
    if (filenameMatch) {
      filename = filenameMatch[1];
    }
  }

  // Download the file
  const blob = await response.blob();
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);
}
