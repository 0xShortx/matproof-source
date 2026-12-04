'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@matproof/ui';
import { cn } from '@matproof/ui/cn';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import type { FileRejection } from 'react-dropzone';
import Dropzone from 'react-dropzone';
import useSWR from 'swr';
import { useTranslations } from 'next-intl';

interface StepEvidenceUploadProps {
  orgId: string;
  aiSystemId: string;
  assessmentId: string;
  stepId: string;
}

interface AttachmentRow {
  id: string;
  name: string;
  type?: string;
  size?: number;
  downloadUrl: string;
  createdAt?: string;
}

const fetcher = ([url, orgId]: [string, string]): Promise<AttachmentRow[]> =>
  fetch(url, {
    headers: { 'X-Organization-Id': orgId },
    credentials: 'include',
  }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

// Browser FileReader → base64 (strip the "data:...;base64," prefix —
// the API DTO expects the raw base64 payload).
function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('FileReader returned non-string'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function StepEvidenceUpload({
  orgId,
  aiSystemId,
  assessmentId,
  stepId,
}: StepEvidenceUploadProps) {
  const t = useTranslations('aiSystems.conformityChecklist.evidence');
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
  const listUrl = `${apiBase}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/steps/${stepId}/attachments`;

  const { data: attachments, mutate, isLoading } = useSWR<AttachmentRow[]>(
    [listUrl, orgId],
    fetcher,
    { revalidateOnFocus: false },
  );

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const tEvidence = useTranslations(
    'aiSystems.conformityChecklist.evidence.deleteConfirm',
  );

  const handleDrop = async (
    accepted: File[],
    rejected: FileRejection[],
  ) => {
    setError(null);
    if (rejected.length > 0) {
      const first = rejected[0];
      setError(
        first.errors?.[0]?.message ?? t('uploadError'),
      );
    }
    if (accepted.length === 0) return;
    setUploading(true);
    try {
      // Loop sequentially so order on the server matches drop order +
      // we don't fan out 10 simultaneous 100MB uploads.
      for (const file of accepted) {
        const fileData = await readFileAsBase64(file);
        const res = await fetch(listUrl, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type || 'application/octet-stream',
            fileData,
          }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.message || `HTTP ${res.status}`);
        }
      }
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('uploadError'));
    } finally {
      setUploading(false);
    }
  };

  const performDelete = async (attachmentId: string) => {
    setError(null);
    setDeletingId(attachmentId);
    try {
      const res = await fetch(`${listUrl}/${attachmentId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Organization-Id': orgId },
      });
      if (!res.ok && res.status !== 204) {
        throw new Error(`HTTP ${res.status}`);
      }
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('deleteError'));
    } finally {
      setDeletingId(null);
    }
  };

  const list = attachments ?? [];

  return (
    <div className="mt-4 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {t('title')}
        </p>
        {uploading && (
          <span
            aria-live="polite"
            className="flex items-center gap-1 text-[10px] text-muted-foreground"
          >
            <Loader2 aria-hidden="true" className="h-3 w-3 animate-spin" />
            {t('uploading')}
          </span>
        )}
      </div>

      {/* Existing attachments */}
      {!isLoading && list.length > 0 && (
        <ul className="space-y-1">
          {list.map((att) => (
            <li
              key={att.id}
              className="flex items-center justify-between gap-2 rounded-md border bg-background px-3 py-1.5 text-xs"
            >
              <a
                href={att.downloadUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 flex-1 items-center gap-2 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
              >
                <FileText
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                />
                <span className="truncate font-medium">{att.name}</span>
                {att.size !== undefined && (
                  <span className="shrink-0 text-muted-foreground">
                    {formatSize(att.size)}
                  </span>
                )}
              </a>
              <button
                type="button"
                onClick={() => setPendingDeleteId(att.id)}
                disabled={deletingId === att.id}
                aria-label={t('delete')}
                className="text-muted-foreground hover:text-destructive disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
              >
                {deletingId === att.id ? (
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Dropzone */}
      <Dropzone
        onDrop={handleDrop}
        maxSize={100 * 1024 * 1024}
        multiple
        disabled={uploading}
      >
        {({ getRootProps, getInputProps, isDragActive }) => (
          <div
            {...getRootProps()}
            aria-disabled={uploading}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-3 py-4 text-center transition-colors',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              isDragActive
                ? 'border-primary bg-primary/5'
                : 'border-border bg-muted/20 hover:border-primary/40 hover:bg-muted/40',
              uploading && 'pointer-events-none opacity-50',
            )}
          >
            <input {...getInputProps()} />
            <Upload aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              {isDragActive ? t('dropHere') : t('browseFiles')}
            </p>
          </div>
        )}
      </Dropzone>

      {error && (
        <p role="alert" aria-live="polite" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <AlertDialog
        open={!!pendingDeleteId}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tEvidence('title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {tEvidence('description')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tEvidence('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const id = pendingDeleteId;
                setPendingDeleteId(null);
                if (id) void performDelete(id);
              }}
            >
              {tEvidence('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
