'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface DeclarationFormProps {
  aiSystemId: string;
  assessmentId: string;
  orgId: string;
  isGenerated: boolean;
  signatory?: string | null;
  signatoryRole?: string | null;
  standardsApplied?: string[];
  declarationGeneratedAt?: string | null;
  // Annex V prefill (from the AI system / assessment)
  place?: string | null;
  providerAddress?: string | null;
  authorisedRepName?: string | null;
  authorisedRepAddress?: string | null;
  processesPersonalData?: boolean;
  systemReference?: string | null;
}

export function DeclarationForm({
  aiSystemId,
  assessmentId,
  orgId,
  isGenerated,
  signatory: existingSignatory,
  signatoryRole: existingRole,
  standardsApplied: existingStandards,
  declarationGeneratedAt,
  place: existingPlace,
  providerAddress: existingProviderAddress,
  authorisedRepName: existingAuthRepName,
  authorisedRepAddress: existingAuthRepAddress,
  processesPersonalData: existingProcessesPersonalData,
  systemReference: existingSystemReference,
}: DeclarationFormProps) {
  const [signatory, setSignatory] = useState(existingSignatory || '');
  const [signatoryRole, setSignatoryRole] = useState(existingRole || '');
  const [standardsInput, setStandardsInput] = useState(
    existingStandards?.join(', ') || '',
  );
  const [place, setPlace] = useState(existingPlace || '');
  const [providerAddress, setProviderAddress] = useState(
    existingProviderAddress || '',
  );
  const [authorisedRepName, setAuthorisedRepName] = useState(
    existingAuthRepName || '',
  );
  const [authorisedRepAddress, setAuthorisedRepAddress] = useState(
    existingAuthRepAddress || '',
  );
  const [processesPersonalData, setProcessesPersonalData] = useState(
    existingProcessesPersonalData ?? false,
  );
  const [systemReference, setSystemReference] = useState(
    existingSystemReference || '',
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('aiSystems');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const handleUploadSigned = async (file: File) => {
    setIsUploading(true);
    setError(null);
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      const fileData = dataUrl.split(',')[1] ?? '';
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/upload-signed-declaration`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Organization-Id': orgId },
          body: JSON.stringify({
            fileData,
            fileName: file.name,
            signatory: signatory || undefined,
            signatoryRole: signatoryRole || undefined,
          }),
          credentials: 'include',
        },
      );
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to upload signed declaration');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const standardsApplied = standardsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (standardsApplied.length === 0) {
      setError(t('documents.standardsRequired'));
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/generate-declaration`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({
            signatory,
            signatoryRole,
            standardsApplied,
            place: place || undefined,
            providerAddress: providerAddress || undefined,
            authorisedRepName: authorisedRepName || undefined,
            authorisedRepAddress: authorisedRepAddress || undefined,
            processesPersonalData,
            systemReference: systemReference || undefined,
          }),
          credentials: 'include',
        },
      );

      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to generate declaration');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isGenerated && !replacing) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-primary">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{t('documents.declarationGenerated')}</span>
        </div>
        {declarationGeneratedAt && (
          <p className="text-xs text-muted-foreground">
            {t('documents.generatedOn')} {new Date(declarationGeneratedAt).toLocaleDateString()}
          </p>
        )}
        <div className="space-y-1 text-sm">
          <p>
            <span className="text-muted-foreground">{t('documents.signatory')}:</span>{' '}
            <span className="font-medium">{existingSignatory}</span>
          </p>
          <p>
            <span className="text-muted-foreground">{t('documents.role')}:</span>{' '}
            <span className="font-medium">{existingRole}</span>
          </p>
          {existingStandards && existingStandards.length > 0 && (
            <div>
              <span className="text-muted-foreground">{t('documents.standards')}:</span>
              <ul className="ml-4 mt-1 list-disc text-xs">
                {existingStandards.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setReplacing(true)}
          className="text-xs font-medium text-primary hover:underline"
        >
          {t('documents.replaceDeclaration')}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('documents.signatory')} *
        </label>
        <input
          type="text"
          value={signatory}
          onChange={(e) => setSignatory(e.target.value)}
          required
          placeholder={t('documents.signatoryPlaceholder')}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('documents.role')} *
        </label>
        <input
          type="text"
          value={signatoryRole}
          onChange={(e) => setSignatoryRole(e.target.value)}
          required
          placeholder={t('documents.rolePlaceholder')}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('documents.standards')} *
        </label>
        <input
          type="text"
          value={standardsInput}
          onChange={(e) => setStandardsInput(e.target.value)}
          required
          placeholder={t('documents.standardsPlaceholder')}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {t('documents.standardsHint')}
        </p>
      </div>

      {/* Annex V details (Regulation (EU) 2024/1689). Optional — prefilled from
          the AI system; persisted on generate so they stick for next time. */}
      <div className="space-y-4 border-t pt-4">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Declaration details (Annex V)
        </span>

        <div>
          <label className="mb-1 block text-sm font-medium">Place of issue</label>
          <input
            type="text"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="e.g. Berlin, Germany"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Provider address</label>
          <textarea
            value={providerAddress}
            onChange={(e) => setProviderAddress(e.target.value)}
            rows={2}
            placeholder="Provider legal address"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Unique system reference
          </label>
          <input
            type="text"
            value={systemReference}
            onChange={(e) => setSystemReference(e.target.value)}
            placeholder="Serial / deployment ID for traceability"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">
              Authorised representative
            </label>
            <input
              type="text"
              value={authorisedRepName}
              onChange={(e) => setAuthorisedRepName(e.target.value)}
              placeholder="Name (if provider outside the EU)"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              Representative address
            </label>
            <input
              type="text"
              value={authorisedRepAddress}
              onChange={(e) => setAuthorisedRepAddress(e.target.value)}
              placeholder="Address"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={processesPersonalData}
            onChange={(e) => setProcessesPersonalData(e.target.checked)}
            className="h-4 w-4 rounded border"
          />
          This AI system processes personal data (adds the GDPR-conformity
          statement)
        </label>
      </div>

      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      <button
        type="submit"
        disabled={isLoading || !signatory || !signatoryRole}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {isLoading ? t('documents.generating') : t('documents.generateDeclaration')}
      </button>

      {/* BYO: provider signs externally (eIDAS QES / DocuSign / wet-ink) and uploads */}
      <div className="border-t pt-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('documents.orUploadSigned')}
          </span>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">
          {t('documents.uploadSignedHint')}
        </p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50">
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            disabled={isUploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadSigned(f);
              e.target.value = '';
            }}
          />
          {isUploading ? t('documents.uploading') : t('documents.uploadSignedDeclaration')}
        </label>
      </div>
    </form>
  );
}
