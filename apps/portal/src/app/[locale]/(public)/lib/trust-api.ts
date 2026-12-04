const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'https://api.matproof.com';

function trustUrl(path: string): string {
  return `${API_BASE}/v1/trust-access${path}`;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body.message || `API error: ${res.status} ${res.statusText}`,
    );
  }

  return res.json();
}

// ── Portal Info ──────────────────────────────────────────────

export async function getPortalInfo(slug: string) {
  return fetchJson<import('../types/trust').PortalInfo>(
    trustUrl(`/${encodeURIComponent(slug)}/info`),
    { next: { revalidate: 60 } },
  );
}

export async function getPortalFaqs(slug: string) {
  return fetchJson<{ faqs: import('../types/trust').FaqItem[] | null }>(
    trustUrl(`/${encodeURIComponent(slug)}/faqs`),
    { next: { revalidate: 60 } },
  );
}

// ── Access Requests ──────────────────────────────────────────

export async function submitAccessRequest(
  slug: string,
  data: {
    name: string;
    email: string;
    company?: string;
    jobTitle?: string;
    purpose?: string;
    requestedDurationDays?: number;
  },
) {
  return fetchJson<{ id: string; status: string; message: string }>(
    trustUrl(`/${encodeURIComponent(slug)}/requests`),
    { method: 'POST', body: JSON.stringify(data) },
  );
}

export async function reclaimAccess(slug: string, email: string) {
  return fetchJson<{ message: string }>(
    trustUrl(`/${encodeURIComponent(slug)}/reclaim`),
    { method: 'POST', body: JSON.stringify({ email }) },
  );
}

// ── NDA ──────────────────────────────────────────────────────

export async function getNdaByToken(token: string) {
  return fetchJson<import('../types/trust').NdaInfo>(
    trustUrl(`/nda/${encodeURIComponent(token)}`),
  );
}

export async function previewNda(token: string) {
  return fetchJson<{ pdfDownloadUrl: string }>(
    trustUrl(`/nda/${encodeURIComponent(token)}/preview-nda`),
    { method: 'POST' },
  );
}

export async function signNda(
  token: string,
  data: { name: string; email: string; accept: boolean },
) {
  return fetchJson<{
    message: string;
    grant: { id: string; expiresAt: string };
    pdfDownloadUrl: string;
    portalUrl: string;
    expiresAt: string;
  }>(trustUrl(`/nda/${encodeURIComponent(token)}/sign`), {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ── Access Portal ────────────────────────────────────────────

export async function getGrantByAccessToken(token: string) {
  return fetchJson<import('../types/trust').AccessGrantInfo>(
    trustUrl(`/access/${encodeURIComponent(token)}`),
  );
}

export async function getPoliciesByToken(token: string) {
  return fetchJson<import('../types/trust').PolicyItem[]>(
    trustUrl(`/access/${encodeURIComponent(token)}/policies`),
  );
}

export async function downloadAllPolicies(token: string) {
  return fetchJson<import('../types/trust').DownloadResult>(
    trustUrl(`/access/${encodeURIComponent(token)}/policies/download-all`),
  );
}

export async function downloadAllPoliciesZip(token: string) {
  return fetchJson<import('../types/trust').DownloadResult>(
    trustUrl(`/access/${encodeURIComponent(token)}/policies/download-all-zip`),
  );
}

export async function getComplianceResourcesByToken(token: string) {
  return fetchJson<import('../types/trust').ComplianceResource[]>(
    trustUrl(`/access/${encodeURIComponent(token)}/compliance-resources`),
  );
}

export async function downloadComplianceResource(
  token: string,
  framework: string,
) {
  return fetchJson<import('../types/trust').DownloadResult>(
    trustUrl(
      `/access/${encodeURIComponent(token)}/compliance-resources/${encodeURIComponent(framework)}`,
    ),
  );
}

export async function getTrustDocumentsByToken(token: string) {
  return fetchJson<import('../types/trust').TrustDocument[]>(
    trustUrl(`/access/${encodeURIComponent(token)}/documents`),
  );
}

export async function downloadTrustDocument(
  token: string,
  documentId: string,
) {
  return fetchJson<import('../types/trust').DownloadResult>(
    trustUrl(
      `/access/${encodeURIComponent(token)}/documents/${encodeURIComponent(documentId)}`,
    ),
  );
}

export async function downloadAllTrustDocuments(token: string) {
  return fetchJson<import('../types/trust').DownloadResult>(
    trustUrl(`/access/${encodeURIComponent(token)}/documents/download-all`),
  );
}
