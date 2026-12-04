'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';

export function NotFoundBackButton() {
  const router = useRouter();

  return (
    <button
      onClick={() => router.back()}
      className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
    >
      <ArrowLeft className="w-4 h-4" />
      Go Back
    </button>
  );
}
