'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface CreateProgrammeButtonProps {
  orgId: string;
  frameworkInstanceId: string;
}

export function CreateProgrammeButton({
  orgId,
  frameworkInstanceId,
}: CreateProgrammeButtonProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const handleCreate = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      // Default to the current calendar year (the service fills the period).
      const res = await fetch(`${apiBase}/v1/resilience-testing-programmes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-Id': orgId,
        },
        body: JSON.stringify({ frameworkInstanceId }),
        credentials: 'include',
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }

      const created = (await res.json()) as { id: string };
      router.push(
        `/${orgId}/frameworks/${frameworkInstanceId}/resilience-programme/${created.id}`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create programme');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleCreate}
        disabled={isSubmitting}
        className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {isSubmitting ? 'Creating…' : 'Create programme'}
      </button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
