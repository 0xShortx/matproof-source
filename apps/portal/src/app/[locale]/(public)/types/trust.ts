export interface PortalInfo {
  organizationName: string;
  primaryColor: string | null;
  friendlyUrl: string;
  frameworks: FrameworkInfo[];
  /** Published policies, titles only. Content needs an approved access request. */
  publishedPolicies?: Array<{ id: string; name: string }>;
}

export interface FrameworkInfo {
  key: string;
  label: string;
  enabled: boolean;
  status: 'started' | 'in_progress' | 'compliant';
}

export interface FaqItem {
  id?: string;
  question: string;
  answer: string;
  order: number;
}

export interface NdaInfo {
  id: string;
  organizationName: string;
  requesterName: string;
  requesterEmail: string;
  expiresAt: string;
  portalUrl: string;
  status: 'pending' | 'signed' | 'expired' | 'void';
  message?: string;
}

export interface AccessGrantInfo {
  organizationName: string;
  expiresAt: string;
  subjectEmail: string;
  ndaPdfUrl: string | null;
}

export interface PolicyItem {
  id: string;
  name: string;
  description: string | null;
  lastPublishedAt: string | null;
  updatedAt: string;
}

export interface ComplianceResource {
  framework: string;
  fileName: string;
  fileSize: number;
  updatedAt: string;
}

export interface TrustDocument {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DownloadResult {
  signedUrl?: string;
  downloadUrl?: string;
  fileName?: string;
  name?: string;
  fileSize?: number;
  fileCount?: number;
  policyCount?: number;
}
