'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@matproof/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { TrustShell } from '../../components/TrustShell';
import {
  downloadAllPolicies,
  downloadAllPoliciesZip,
  downloadComplianceResource,
  downloadTrustDocument,
  downloadAllTrustDocuments,
} from '../../lib/trust-api';
import type {
  AccessGrantInfo,
  PolicyItem,
  ComplianceResource,
  TrustDocument,
} from '../../types/trust';
import {
  Download,
  FileText,
  Shield,
  FolderOpen,
  Clock,
  Archive,
} from 'lucide-react';

interface AccessPortalProps {
  token: string;
  grant: AccessGrantInfo;
  policies: PolicyItem[];
  complianceResources: ComplianceResource[];
  documents: TrustDocument[];
}

const FRAMEWORK_LABELS: Record<string, string> = {
  iso_27001: 'ISO 27001',
  iso_42001: 'ISO 42001',
  gdpr: 'GDPR',
  hipaa: 'HIPAA',
  soc2_type1: 'SOC 2 Type 1',
  soc2_type2: 'SOC 2 Type 2',
  pci_dss: 'PCI DSS',
  nen_7510: 'NEN 7510',
  iso_9001: 'ISO 9001',
};

export function AccessPortal({
  token,
  grant,
  policies,
  complianceResources,
  documents,
}: AccessPortalProps) {
  const t = useTranslations('trust');
  const tc = useTranslations('common');
  const tp = useTranslations('policy');
  const expiresAt = new Date(grant.expiresAt);
  const daysLeft = Math.max(
    0,
    Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  );

  return (
    <TrustShell organizationName={grant.organizationName}>
      {/* Header */}
      <div className="space-y-2 pb-6">
        <h1 className="text-2xl font-bold">
          {t('accessPortal.compliancePortal', { organization: grant.organizationName })}
        </h1>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {t('accessPortal.accessExpires', { days: daysLeft, date: expiresAt.toLocaleDateString() })}
          </span>
        </div>
      </div>

      <div className="space-y-8">
        {/* Policies Section */}
        {policies.length > 0 && (
          <PolicySection token={token} policies={policies} />
        )}

        {/* Compliance Certificates */}
        {complianceResources.length > 0 && (
          <ComplianceSection
            token={token}
            resources={complianceResources}
          />
        )}

        {/* Additional Documents */}
        {documents.length > 0 && (
          <DocumentsSection token={token} documents={documents} />
        )}

        {/* NDA Download */}
        {grant.ndaPdfUrl && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                {t('accessPortal.signedNda')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="outline" asChild>
                <a
                  href={grant.ndaPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="mr-2 h-4 w-4" />
                  {t('accessPortal.downloadSignedNda')}
                </a>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </TrustShell>
  );
}

// ── Policy Section ───────────────────────────────────────────

function PolicySection({
  token,
  policies,
}: {
  token: string;
  policies: PolicyItem[];
}) {
  const tp = useTranslations('policy');
  const [downloading, setDownloading] = useState<string | null>(null);

  async function handleDownloadAll(format: 'pdf' | 'zip') {
    setDownloading(format);
    try {
      const result =
        format === 'pdf'
          ? await downloadAllPolicies(token)
          : await downloadAllPoliciesZip(token);
      const url = result.downloadUrl || result.signedUrl;
      if (url) window.open(url, '_blank');
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {tp('policies')}
            </CardTitle>
            <CardDescription>
              {tp('publishedPolicies', { count: policies.length })}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDownloadAll('pdf')}
              disabled={!!downloading}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              {downloading === 'pdf' ? tp('generating') : tp('allPdf')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDownloadAll('zip')}
              disabled={!!downloading}
            >
              <Archive className="mr-1.5 h-3.5 w-3.5" />
              {downloading === 'zip' ? tp('generating') : tp('allZip')}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {policies.map((policy) => (
            <div
              key={policy.id}
              className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{policy.name}</p>
                {policy.description && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {policy.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Compliance Section ───────────────────────────────────────

function ComplianceSection({
  token,
  resources,
}: {
  token: string;
  resources: ComplianceResource[];
}) {
  const t = useTranslations('trust');
  const tc = useTranslations('common');
  const [downloading, setDownloading] = useState<string | null>(null);

  async function handleDownload(framework: string) {
    setDownloading(framework);
    try {
      const result = await downloadComplianceResource(token, framework);
      const url = result.signedUrl || result.downloadUrl;
      if (url) window.open(url, '_blank');
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Shield className="h-5 w-5" />
          {t('accessPortal.complianceCertificates')}
        </CardTitle>
        <CardDescription>
          {t('accessPortal.certificatesAvailable', { count: resources.length })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {resources.map((res) => (
            <div
              key={res.framework}
              className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {FRAMEWORK_LABELS[res.framework] || res.framework}
                </p>
                <p className="text-xs text-muted-foreground">
                  {res.fileName} ·{' '}
                  {(res.fileSize / 1024).toFixed(0)} KB
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleDownload(res.framework)}
                disabled={downloading === res.framework}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                {downloading === res.framework ? tc('loading') : tc('download')}
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Documents Section ────────────────────────────────────────

function DocumentsSection({
  token,
  documents,
}: {
  token: string;
  documents: TrustDocument[];
}) {
  const t = useTranslations('trust');
  const tc = useTranslations('common');
  const tp = useTranslations('policy');
  const [downloading, setDownloading] = useState<string | null>(null);

  async function handleDownload(docId: string) {
    setDownloading(docId);
    try {
      const result = await downloadTrustDocument(token, docId);
      const url = result.signedUrl || result.downloadUrl;
      if (url) window.open(url, '_blank');
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloading(null);
    }
  }

  async function handleDownloadAll() {
    setDownloading('all');
    try {
      const result = await downloadAllTrustDocuments(token);
      const url = result.downloadUrl || result.signedUrl;
      if (url) window.open(url, '_blank');
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <FolderOpen className="h-5 w-5" />
              {t('accessPortal.additionalDocuments')}
            </CardTitle>
            <CardDescription>
              {t('accessPortal.documentsAvailable', { count: documents.length })}
            </CardDescription>
          </div>
          {documents.length > 1 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadAll}
              disabled={downloading === 'all'}
            >
              <Archive className="mr-1.5 h-3.5 w-3.5" />
              {downloading === 'all' ? tp('generating') : t('accessPortal.downloadAll')}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{doc.name}</p>
                {doc.description && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {doc.description}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleDownload(doc.id)}
                disabled={downloading === doc.id}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                {downloading === doc.id ? tc('loading') : tc('download')}
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
