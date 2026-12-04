'use client';

import { useCallback, useState } from 'react';

interface ValidationResponse {
  file: { name: string; mimeType: string; size: number };
  contentIntegrity: 'valid' | 'invalid' | 'absent';
  signatureTrust: 'absent';
  jumbfSize: number;
  manifestSummary: {
    claimGenerator: string | null;
    hasSignatureBox: boolean;
    hasTimestampBox: boolean;
    manifestVersion: string | null;
  };
  errors: string[];
  disclaimer: string;
}

export function C2paValidatorClient({ orgId }: { orgId: string }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ValidationResponse | null>(null);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const validate = useCallback(
    async (file: File) => {
      setIsUploading(true);
      setError(null);
      setResult(null);
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch(`${apiBase}/v1/c2pa/validate`, {
          method: 'POST',
          headers: { 'X-Organization-Id': orgId },
          body: fd,
          credentials: 'include',
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.message || `HTTP ${res.status}`);
        }
        const data = (await res.json()) as ValidationResponse;
        setResult(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed');
      } finally {
        setIsUploading(false);
      }
    },
    [apiBase, orgId],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const f = e.dataTransfer.files?.[0];
      if (f) void validate(f);
    },
    [validate],
  );

  return (
    <div className="space-y-6">
      <label
        htmlFor="c2pa-file"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-16 text-center transition ${
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/30 hover:border-muted-foreground/50'
        }`}
      >
        <span className="text-base font-medium">
          {isUploading ? 'Validating...' : 'Drop a media file here'}
        </span>
        <span className="mt-1 text-xs text-muted-foreground">
          JPEG, PNG, MP4, WEBP, AVIF, etc. — 25 MB max
        </span>
        <input
          id="c2pa-file"
          type="file"
          accept="image/*,video/*,audio/*,application/pdf"
          disabled={isUploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void validate(f);
          }}
          className="hidden"
        />
      </label>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {result && <ResultView result={result} />}
    </div>
  );
}

function ResultView({ result }: { result: ValidationResponse }) {
  const hasManifest = result.contentIntegrity === 'valid';

  return (
    <section className="space-y-4 rounded-lg border p-6">
      <header className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">{result.file.name}</h3>
          <p className="text-xs text-muted-foreground">
            {result.file.mimeType} · {formatBytes(result.file.size)}
          </p>
        </div>
        <StatusBadge label="C2PA manifest" status={result.contentIntegrity} />
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <KV label="JUMBF size">
          {result.jumbfSize > 0 ? formatBytes(result.jumbfSize) : '—'}
        </KV>
        <KV label="Signature trust">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-muted-foreground" />
            <span className="capitalize">{result.signatureTrust}</span>
          </span>
        </KV>
        <KV label="Claim generator">
          {result.manifestSummary.claimGenerator ?? '—'}
        </KV>
        <KV label="Manifest version">
          {result.manifestSummary.manifestVersion ?? '—'}
        </KV>
        <KV label="Signature box">
          {result.manifestSummary.hasSignatureBox ? 'present' : 'absent'}
        </KV>
        <KV label="Timestamp box">
          {result.manifestSummary.hasTimestampBox ? 'present' : 'absent'}
        </KV>
      </div>

      {hasManifest && (
        <p className="rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning-foreground">
          Manifest detected. <strong>Cryptographic signature was not verified.</strong>{' '}
          Treat the metadata above as unverified claims until full trust-chain
          validation is added.
        </p>
      )}

      {result.errors.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Errors
          </h4>
          <ul className="mt-1 list-disc pl-5 text-sm text-destructive">
            {result.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function StatusBadge({
  label,
  status,
}: {
  label: string;
  status: 'valid' | 'invalid' | 'absent';
}) {
  const palette = {
    valid: 'bg-primary/10 text-primary',
    invalid: 'bg-destructive/10 text-destructive',
    absent: 'bg-muted text-muted-foreground',
  } as const;
  const text = {
    valid: 'Present',
    invalid: 'Malformed',
    absent: 'Absent',
  } as const;
  return (
    <div className="text-right">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span
        className={`ml-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${palette[status]}`}
      >
        {text[status]}
      </span>
    </div>
  );
}

function KV({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
