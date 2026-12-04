'use client';

import type { Device, DeviceControlEvidence, Member, User } from '@db';
import { Laptop, ShieldAlert, ShieldCheck } from 'lucide-react';

type DeviceEvidenceWithRelations = DeviceControlEvidence & {
  device: Pick<Device, 'id' | 'name' | 'hostname'> & {
    member:
      | (Pick<Member, 'id'> & {
          user: Pick<User, 'name' | 'email'>;
        })
      | null;
  };
};

interface RequirementDeviceCoverageProps {
  deviceEvidence: DeviceEvidenceWithRelations[];
}

const CHECK_TYPE_LABELS: Record<string, string> = {
  disk_encryption: 'Disk encryption',
  antivirus: 'Antivirus',
  password_policy: 'Password policy',
  screen_lock: 'Screen lock',
  firewall: 'Firewall',
  os_patch_freshness: 'OS patch freshness',
  av_signature_freshness: 'AV signature freshness',
  backup: 'Backup',
};

export function RequirementDeviceCoverage({
  deviceEvidence,
}: RequirementDeviceCoverageProps) {
  if (deviceEvidence.length === 0) return null;

  const passing = deviceEvidence.filter((e) => e.passed).length;
  const failing = deviceEvidence.length - passing;

  return (
    <div className="space-y-4">
      <div className="border-muted flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-medium">Device coverage</h2>
          <span className="text-muted-foreground bg-muted/50 rounded-xs px-2 py-1 text-xs tabular-nums">
            {deviceEvidence.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {passing > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <ShieldCheck className="h-3 w-3" />
              {passing} passing
            </span>
          )}
          {failing > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
              <ShieldAlert className="h-3 w-3" />
              {failing} failing
            </span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {deviceEvidence.map((e) => {
          const Icon = e.passed ? ShieldCheck : ShieldAlert;
          const label = CHECK_TYPE_LABELS[e.checkType] ?? e.checkType;
          const memberLabel =
            e.device.member?.user.name ??
            e.device.member?.user.email ??
            'Unassigned';
          return (
            <div
              key={e.id}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/30"
            >
              <div className="flex items-center gap-3">
                <Laptop className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">
                      {e.device.name || e.device.hostname || 'Device'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                        e.passed
                          ? 'bg-primary/10 text-primary'
                          : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{memberLabel}</span>
                    <span className="text-muted-foreground/50">|</span>
                    <span>
                      Last check-in{' '}
                      {new Date(e.lastCheckIn).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
