'use client';

import { useTranslations } from 'next-intl';

interface ExportPdfLinkProps {
  orgId: string;
  friaId: string;
  aiSystemName: string;
}

export function ExportPdfLink({ orgId, friaId, aiSystemName }: ExportPdfLinkProps) {
  const t = useTranslations('aiSystems.fria.actions');
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const handleClick = async () => {
    // Cookie-authenticated fetch (browser carries the session cookie thanks
    // to the X-Organization-Id header + credentials: 'include').
    const res = await fetch(`${apiBase}/v1/fria/${friaId}/export-pdf`, {
      headers: { 'X-Organization-Id': orgId },
      credentials: 'include',
    });
    if (!res.ok) {
      alert(`PDF export failed: HTTP ${res.status}`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FRIA_${aiSystemName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-muted"
    >
      {t('exportPdf')}
    </button>
  );
}
