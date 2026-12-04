import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { db } from '@db/server';
import { Link } from '@/i18n/navigation';
import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';

interface FrameworkRow {
  frameworkInstanceId: string;
  frameworkName: string;
  frameworkVersion: string;
  totalEvidence: number;
  passingEvidence: number;
  failingEvidence: number;
  uniqueDevices: number;
}

/**
 * Org-wide per-framework device-coverage grid for the Devices tab.
 * Aggregates DeviceControlEvidence rows the device-agent has produced
 * across each FrameworkInstance the org has activated, so an admin can
 * eyeball "ISO 27001: 87% / SOC 2: 92% / HIPAA: 100%" at a glance and
 * drill into a specific framework's requirements page from there.
 *
 * Only renders when the org has at least one DeviceControlEvidence row;
 * paper-only orgs (no device-agent installed) get no card noise.
 */
export async function DeviceFrameworkCoverage({
  organizationId,
}: {
  organizationId: string;
}) {
  const evidence = await db.deviceControlEvidence.findMany({
    where: { device: { organizationId } },
    select: {
      passed: true,
      deviceId: true,
      requirement: {
        select: {
          frameworkId: true,
          framework: { select: { name: true, version: true } },
        },
      },
    },
  });

  if (evidence.length === 0) return null;

  const frameworkInstances = await db.frameworkInstance.findMany({
    where: { organizationId, deletedAt: null },
    select: {
      id: true,
      frameworkId: true,
      framework: { select: { id: true, name: true, version: true } },
    },
  });

  const instanceByFrameworkId = new Map<string, (typeof frameworkInstances)[number]>();
  for (const fi of frameworkInstances) {
    instanceByFrameworkId.set(fi.frameworkId, fi);
  }

  const rowsByFramework = new Map<string, FrameworkRow>();
  for (const e of evidence) {
    const frameworkId = e.requirement.frameworkId;
    const fi = instanceByFrameworkId.get(frameworkId);
    if (!fi) continue;
    let row = rowsByFramework.get(frameworkId);
    if (!row) {
      row = {
        frameworkInstanceId: fi.id,
        frameworkName: fi.framework.name,
        frameworkVersion: fi.framework.version,
        totalEvidence: 0,
        passingEvidence: 0,
        failingEvidence: 0,
        uniqueDevices: 0,
      };
      rowsByFramework.set(frameworkId, row);
    }
    row.totalEvidence += 1;
    if (e.passed) row.passingEvidence += 1;
    else row.failingEvidence += 1;
  }

  const seenDevicesByFramework = new Map<string, Set<string>>();
  for (const e of evidence) {
    const frameworkId = e.requirement.frameworkId;
    if (!instanceByFrameworkId.has(frameworkId)) continue;
    let set = seenDevicesByFramework.get(frameworkId);
    if (!set) {
      set = new Set();
      seenDevicesByFramework.set(frameworkId, set);
    }
    set.add(e.deviceId);
  }
  for (const [frameworkId, set] of seenDevicesByFramework) {
    const row = rowsByFramework.get(frameworkId);
    if (row) row.uniqueDevices = set.size;
  }

  const rows = Array.from(rowsByFramework.values()).sort((a, b) => {
    const aPct = a.totalEvidence === 0 ? 0 : a.passingEvidence / a.totalEvidence;
    const bPct = b.totalEvidence === 0 ? 0 : b.passingEvidence / b.totalEvidence;
    return aPct - bPct;
  });

  if (rows.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Device coverage by framework</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => {
            const pct =
              row.totalEvidence === 0
                ? 0
                : Math.round((row.passingEvidence / row.totalEvidence) * 100);
            const isPerfect = pct === 100;
            const isCritical = pct < 80;
            return (
              <Link
                key={row.frameworkInstanceId}
                href={`/${organizationId}/frameworks/${row.frameworkInstanceId}`}
                className="group rounded-md border p-4 transition-colors hover:border-primary"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-medium">{row.frameworkName}</div>
                    <div className="text-xs text-muted-foreground">
                      {row.frameworkVersion}
                    </div>
                  </div>
                  {isPerfect ? (
                    <ShieldCheck size={18} className="text-emerald-600" />
                  ) : isCritical ? (
                    <ShieldAlert size={18} className="text-red-600" />
                  ) : (
                    <ShieldQuestion size={18} className="text-amber-600" />
                  )}
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <div className="text-3xl font-semibold">{pct}%</div>
                  <Badge
                    variant={isCritical ? 'destructive' : 'outline'}
                    className="font-normal"
                  >
                    {row.passingEvidence}/{row.totalEvidence}
                  </Badge>
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {row.uniqueDevices} device{row.uniqueDevices === 1 ? '' : 's'}
                  {row.failingEvidence > 0 ? (
                    <>
                      {' · '}
                      <span className="text-red-600">
                        {row.failingEvidence} failing check
                        {row.failingEvidence === 1 ? '' : 's'}
                      </span>
                    </>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
