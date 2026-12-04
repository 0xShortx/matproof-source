import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { VulnerableApp } from '../types';

interface Props {
  vulnerableApps: VulnerableApp[] | undefined;
  totalCount: number | null | undefined;
}

/**
 * Per-device "Vulnerable software" card. Shows the apps the matproof
 * device-agent reported, joined to known critical CVEs from NVD. Hidden
 * when the agent has not yet collected an inventory (totalCount === null).
 */
export const VulnerableAppsCard = ({ vulnerableApps, totalCount }: Props) => {
  // Inventory not yet collected — render nothing (no signal to show).
  if (totalCount == null) return null;

  const apps = vulnerableApps ?? [];

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          {apps.length === 0 ? (
            <ShieldCheck className="text-emerald-600" size={18} />
          ) : (
            <ShieldAlert className="text-red-600" size={18} />
          )}
          Vulnerable software
        </CardTitle>
        <Badge variant={apps.length === 0 ? 'outline' : 'destructive'}>
          {apps.length === 0
            ? 'No critical CVEs'
            : `${apps.length} app${apps.length === 1 ? '' : 's'} affected`}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {apps.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            All scanned apps are free of known critical (CVSS ≥ 7) CVEs as of
            the last NVD sync.
          </p>
        ) : (
          apps.map((app) => (
            <div key={`${app.name}@${app.version}`} className="rounded border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="font-medium">{app.name}</div>
                  <div className="text-xs text-muted-foreground">
                    Version {app.version}
                  </div>
                </div>
                <Badge variant="destructive">
                  {app.cves.length} CVE{app.cves.length === 1 ? '' : 's'}
                </Badge>
              </div>
              <ul className="mt-2 space-y-1">
                {app.cves.slice(0, 5).map((cve) => (
                  <li key={cve.cveId} className="flex items-start gap-2 text-sm">
                    <Badge variant="outline" className="font-mono">
                      {cve.cvssScore.toFixed(1)}
                    </Badge>
                    <a
                      href={`https://nvd.nist.gov/vuln/detail/${cve.cveId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs text-blue-600 hover:underline"
                    >
                      {cve.cveId}
                      <ExternalLink size={10} className="ml-1 inline" />
                    </a>
                    <span className="line-clamp-2 text-xs text-muted-foreground">
                      {cve.summary}
                    </span>
                  </li>
                ))}
                {app.cves.length > 5 && (
                  <li className="text-xs text-muted-foreground">
                    +{app.cves.length - 5} more — view all on NVD
                  </li>
                )}
              </ul>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};
