'use client';

import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Check, Copy, Download } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';

interface BadgeConfig {
  key: string;
  label: string;
  darkFile: string;
  lightFile: string;
}

const FRAMEWORK_BADGES: BadgeConfig[] = [
  { key: 'iso27001', label: 'ISO 27001', darkFile: 'iso27001.svg', lightFile: 'iso27001-light.svg' },
  { key: 'iso42001', label: 'ISO 42001', darkFile: 'iso42001.svg', lightFile: 'iso42001-light.svg' },
  { key: 'iso9001', label: 'ISO 9001', darkFile: 'iso9001.svg', lightFile: 'iso9001-light.svg' },
  { key: 'soc2type1', label: 'SOC 2 Type I', darkFile: 'soc2-type1.svg', lightFile: 'soc2-type1-light.svg' },
  { key: 'soc2type2', label: 'SOC 2 Type II', darkFile: 'soc2-type2.svg', lightFile: 'soc2-type2-light.svg' },
  { key: 'gdpr', label: 'GDPR', darkFile: 'gdpr.svg', lightFile: 'gdpr-light.svg' },
  { key: 'hipaa', label: 'HIPAA', darkFile: 'hipaa.svg', lightFile: 'hipaa-light.svg' },
  { key: 'pcidss', label: 'PCI DSS', darkFile: 'pci-dss.svg', lightFile: 'pci-dss-light.svg' },
  { key: 'nen7510', label: 'NEN 7510', darkFile: 'nen7510.svg', lightFile: 'nen7510-light.svg' },
  { key: 'dora', label: 'DORA', darkFile: 'dora.svg', lightFile: 'dora-light.svg' },
  { key: 'nis2', label: 'NIS 2', darkFile: 'nis2.svg', lightFile: 'nis2-light.svg' },
  { key: 'nistcsf', label: 'NIST CSF', darkFile: 'nist-csf.svg', lightFile: 'nist-csf-light.svg' },
  { key: 'euaiact', label: 'EU AI Act', darkFile: 'eu-ai-act.svg', lightFile: 'eu-ai-act-light.svg' },
  { key: 'cra', label: 'CRA', darkFile: 'cra.svg', lightFile: 'cra-light.svg' },
  { key: 'bafinmarisk', label: 'BaFin MaRisk', darkFile: 'bafin-marisk.svg', lightFile: 'bafin-marisk-light.svg' },
  { key: 'csrd', label: 'CSRD', darkFile: 'csrd.svg', lightFile: 'csrd-light.svg' },
];

const POWERED_BY_BADGES = [
  { key: 'powered-dark', label: 'Dark (Large)', file: 'powered-by-matproof-dark.svg' },
  { key: 'powered-light', label: 'Light (Large)', file: 'powered-by-matproof-light.svg' },
  { key: 'powered-mini-dark', label: 'Dark (Compact)', file: 'powered-by-matproof-minimal.svg' },
  { key: 'powered-mini-light', label: 'Light (Compact)', file: 'powered-by-matproof-minimal-light.svg' },
];

interface BadgesTabProps {
  enabledFrameworks: Record<string, boolean>;
  portalUrl: string;
}

export function BadgesTab({ enabledFrameworks, portalUrl }: BadgesTabProps) {
  const enabledBadges = FRAMEWORK_BADGES.filter((b) => enabledFrameworks[b.key]);

  return (
    <div className="space-y-8">
      {/* Framework Badges */}
      <div>
        <h3 className="text-lg font-semibold">Compliance Badges</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          Add these badges to your website to showcase your compliance status. Only frameworks you have enabled on your Trust Portal are shown.
        </p>

        {enabledBadges.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Enable frameworks on the Portal Settings tab to get downloadable badges.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {enabledBadges.map((badge) => (
              <BadgeCard
                key={badge.key}
                badge={badge}
                portalUrl={portalUrl}
              />
            ))}
          </div>
        )}
      </div>

      {/* Powered by Matproof */}
      <div>
        <h3 className="text-lg font-semibold">Powered by Matproof</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          Show visitors that your compliance is managed by Matproof.
        </p>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {POWERED_BY_BADGES.map((badge) => (
            <PoweredByCard key={badge.key} badge={badge} portalUrl={portalUrl} />
          ))}
        </div>
      </div>
    </div>
  );
}

function BadgeCard({
  badge,
  portalUrl,
}: {
  badge: BadgeConfig;
  portalUrl: string;
}) {
  const [variant, setVariant] = useState<'dark' | 'light'>('dark');
  const file = variant === 'dark' ? badge.darkFile : badge.lightFile;
  const badgeUrl = `/badges/${file}`;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{badge.label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Preview */}
        <div className={`flex items-center justify-center rounded-lg p-6 ${variant === 'dark' ? 'bg-white' : 'bg-gray-900'}`}>
          <Image src={badgeUrl} alt={badge.label} width={160} height={160} className="h-32 w-32" />
        </div>

        {/* Variant toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setVariant('dark')}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${variant === 'dark' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            Dark
          </button>
          <button
            onClick={() => setVariant('light')}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${variant === 'light' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            Light
          </button>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <DownloadButton file={file} label={badge.label} />
          <CopyEmbedButton badgeUrl={badgeUrl} portalUrl={portalUrl} label={badge.label} />
        </div>
      </CardContent>
    </Card>
  );
}

function PoweredByCard({
  badge,
  portalUrl,
}: {
  badge: { key: string; label: string; file: string };
  portalUrl: string;
}) {
  const badgeUrl = `/badges/${badge.file}`;
  const isCompact = badge.key.includes('mini');

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{badge.label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-center rounded-lg bg-gray-50 p-4">
          <Image
            src={badgeUrl}
            alt={badge.label}
            width={isCompact ? 220 : 380}
            height={isCompact ? 48 : 128}
            className={isCompact ? 'h-12' : 'h-24'}
          />
        </div>
        <div className="flex gap-2">
          <DownloadButton file={badge.file} label={badge.label} />
          <CopyEmbedButton badgeUrl={badgeUrl} portalUrl={portalUrl} label={badge.label} />
        </div>
      </CardContent>
    </Card>
  );
}

function DownloadButton({ file, label }: { file: string; label: string }) {
  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = `/badges/${file}`;
    link.download = file;
    link.click();
    toast.success(`${label} badge downloaded`);
  };

  return (
    <Button variant="outline" size="sm" className="flex-1" onClick={handleDownload}>
      <Download className="mr-1.5 h-3.5 w-3.5" />
      Download SVG
    </Button>
  );
}

function CopyEmbedButton({
  badgeUrl,
  portalUrl,
  label,
}: {
  badgeUrl: string;
  portalUrl: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const embedCode = `<a href="${portalUrl}" target="_blank" rel="noopener noreferrer"><img src="https://matproof.com${badgeUrl}" alt="${label} - Powered by Matproof" width="160" height="160" /></a>`;
    await navigator.clipboard.writeText(embedCode);
    setCopied(true);
    toast.success('Embed code copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="outline" size="sm" className="flex-1" onClick={handleCopy}>
      {copied ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
      {copied ? 'Copied!' : 'Copy Embed'}
    </Button>
  );
}
