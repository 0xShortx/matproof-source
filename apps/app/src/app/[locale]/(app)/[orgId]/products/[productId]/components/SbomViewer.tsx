'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

interface Sbom {
  id: string;
  format: string;
  formatVersion: string | null;
  generatedBy: string | null;
  componentCount: number;
  uploadedAt: string;
  rawData: any;
}

export function SbomViewer({ sboms }: { sboms: Sbom[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const t = useTranslations('products');

  if (sboms.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
        <p className="text-muted-foreground">{t('noSboms')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {sboms.map((sbom) => {
        const components = extractComponents(sbom.rawData);
        return (
          <div key={sbom.id} className="rounded-lg border">
            <div
              className="flex cursor-pointer items-center justify-between p-4 hover:bg-muted/25"
              onClick={() => setExpanded(expanded === sbom.id ? null : sbom.id)}
            >
              <div>
                <span className="font-medium uppercase">{sbom.format}</span>
                {sbom.formatVersion && <span className="ml-2 text-sm text-muted-foreground">v{sbom.formatVersion}</span>}
                <span className="ml-4 text-sm text-muted-foreground">{sbom.componentCount} components</span>
              </div>
              <div className="text-sm text-muted-foreground">
                {new Date(sbom.uploadedAt).toLocaleDateString()}
                {sbom.generatedBy && <span className="ml-2">by {sbom.generatedBy}</span>}
              </div>
            </div>
            {expanded === sbom.id && components.length > 0 && (
              <div className="border-t p-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="pb-2 text-left font-medium">Package</th>
                      <th className="pb-2 text-left font-medium">Version</th>
                    </tr>
                  </thead>
                  <tbody>
                    {components.slice(0, 100).map((c, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-1.5">{c.name}</td>
                        <td className="py-1.5 text-muted-foreground">{c.version}</td>
                      </tr>
                    ))}
                    {components.length > 100 && (
                      <tr><td colSpan={2} className="py-2 text-muted-foreground">...and {components.length - 100} more</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function extractComponents(rawData: any): { name: string; version: string }[] {
  if (!rawData) return [];
  // CycloneDX
  if (rawData.components) {
    return rawData.components.map((c: any) => ({ name: c.name || c.purl || '', version: c.version || '' }));
  }
  // SPDX
  if (rawData.packages) {
    return rawData.packages.map((p: any) => ({ name: p.name || '', version: p.versionInfo || '' }));
  }
  return [];
}
