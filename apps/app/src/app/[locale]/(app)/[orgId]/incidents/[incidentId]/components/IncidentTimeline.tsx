'use client';

import { useTranslations } from 'next-intl';
import { format } from 'date-fns';

interface TimelineStep {
  label: string;
  timestamp: string | null;
  status: 'completed' | 'current' | 'pending';
}

export function IncidentTimeline({ incident }: { incident: any }) {
  const t = useTranslations('incidentManagement');

  const steps: TimelineStep[] = [
    {
      label: t('reported'),
      timestamp: incident.createdAt,
      status: 'completed',
    },
    {
      label: t('detectedAt'),
      timestamp: incident.detectedAt,
      status: incident.detectedAt ? 'completed' : getCurrentStep(incident) === 'detected' ? 'current' : 'pending',
    },
    {
      label: t('classifiedAt'),
      timestamp: incident.classifiedAt,
      status: incident.classifiedAt ? 'completed' : getCurrentStep(incident) === 'classified' ? 'current' : 'pending',
    },
    {
      label: t('contained'),
      timestamp: incident.containedAt,
      status: incident.containedAt ? 'completed' : getCurrentStep(incident) === 'contained' ? 'current' : 'pending',
    },
    {
      label: t('resolvedAt'),
      timestamp: incident.resolvedAt,
      status: incident.resolvedAt ? 'completed' : getCurrentStep(incident) === 'resolved' ? 'current' : 'pending',
    },
    {
      label: t('closed'),
      timestamp: incident.closedAt,
      status: incident.closedAt ? 'completed' : getCurrentStep(incident) === 'closed' ? 'current' : 'pending',
    },
  ];

  return (
    <div className="rounded-lg border p-4">
      <h3 className="mb-4 text-sm font-medium text-muted-foreground">{t('timeline')}</h3>
      <div className="space-y-0">
        {steps.map((step, i) => (
          <div key={step.label} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={`h-3 w-3 rounded-full ${
                  step.status === 'completed'
                    ? 'bg-primary'
                    : step.status === 'current'
                      ? 'bg-warning'
                      : 'bg-muted'
                }`}
              />
              {i < steps.length - 1 && (
                <div
                  className={`h-8 w-px ${
                    step.status === 'completed' ? 'bg-primary' : 'bg-muted'
                  }`}
                />
              )}
            </div>
            <div className="pb-3">
              <p className="text-sm font-medium">{step.label}</p>
              {step.timestamp && (
                <p className="text-xs text-muted-foreground">
                  {format(new Date(step.timestamp), 'PPp')}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function getCurrentStep(incident: any): string {
  if (incident.closedAt) return 'closed';
  if (incident.resolvedAt) return 'closed';
  if (incident.containedAt) return 'resolved';
  if (incident.classifiedAt) return 'contained';
  if (incident.detectedAt) return 'classified';
  return 'detected';
}
