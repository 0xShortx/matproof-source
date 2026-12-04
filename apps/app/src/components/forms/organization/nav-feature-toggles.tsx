'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@matproof/ui/card';
import { Switch } from '@matproof/ui';
import { useEffect, useState } from 'react';
import { navFeatureOverrideKey } from '@/components/main-menu';

// Framework-gated sidebar features. These appear automatically when the org
// adds the matching framework; this card lets a user force-show one anyway.
// Keep the framework names in sync with main-menu.tsx item.frameworks.
const GATED_FEATURES = [
  {
    id: 'ai-systems',
    label: 'AI Systems',
    framework: 'EU AI Act',
    desc: 'EU AI Act governance — AI system registry, risk classifications, FRIA.',
  },
  {
    id: 'csrd',
    label: 'CSRD',
    framework: 'CSRD Supply Chain',
    desc: 'Sustainability & supply-chain (CSRD) disclosures.',
  },
  {
    id: 'products',
    label: 'Products (CRA)',
    framework: 'Cyber Resilience Act',
    desc: 'Cyber Resilience Act product risk assessments.',
  },
];

export function NavFeatureToggles({
  orgId,
  activeFrameworks,
}: {
  orgId: string;
  activeFrameworks: string[];
}) {
  const [overrides, setOverrides] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(navFeatureOverrideKey(orgId));
      setOverrides(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setOverrides([]);
    }
  }, [orgId]);

  const setEnabled = (id: string, on: boolean) => {
    const next = on
      ? [...new Set([...overrides, id])]
      : overrides.filter((x) => x !== id);
    setOverrides(next);
    try {
      localStorage.setItem(navFeatureOverrideKey(orgId), JSON.stringify(next));
      // Tell the live sidebar/mobile menu to re-read without a reload.
      window.dispatchEvent(new Event('matproof:navFeatureOverrides'));
    } catch {
      /* ignore storage errors */
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Features</CardTitle>
        <CardDescription>
          <div className="max-w-[600px]">
            Optional, regulation-specific sections in the sidebar. They appear
            automatically when you add the matching framework — turn one on here
            to show it even without the framework.
          </div>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {GATED_FEATURES.map((f) => {
          const activeViaFramework = activeFrameworks.includes(f.framework);
          return (
            <div
              key={f.id}
              className="flex flex-row items-center justify-between rounded-xs border p-3"
            >
              <div className="space-y-0.5 pr-4">
                <div className="text-base">{f.label}</div>
                <div className="text-muted-foreground text-sm">
                  {f.desc}
                  {activeViaFramework
                    ? ` · Shown because ${f.framework} is active.`
                    : ''}
                </div>
              </div>
              <Switch
                checked={activeViaFramework || overrides.includes(f.id)}
                disabled={activeViaFramework}
                onCheckedChange={(checked) => setEnabled(f.id, checked)}
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
