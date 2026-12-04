'use client';

import { useTranslations } from 'next-intl';
import { Shield } from 'lucide-react';

interface TrustShellProps {
  organizationName: string;
  primaryColor?: string | null;
  children: React.ReactNode;
}

export function TrustShell({
  organizationName,
  primaryColor,
  children,
}: TrustShellProps) {
  const t = useTranslations('common');
  const accent = primaryColor || '#004D3D';

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-3 px-6">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: accent }}
          >
            <Shield className="h-4 w-4 text-white" />
          </div>
          <span className="text-lg font-semibold">{organizationName}</span>
          <span className="text-muted-foreground text-sm">{t('trustPortal')}</span>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-6 py-10">{children}</div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-card py-6">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <p className="text-muted-foreground text-xs">
            {t('poweredBy')}{' '}
            <a
              href="https://matproof.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium hover:underline"
            >
              Matproof
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
