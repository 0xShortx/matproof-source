'use client';

import { useTranslations } from 'next-intl';

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
}

interface ComplianceData {
  system: { id: string; name: string; riskCategory: string };
  checklist: ChecklistItem[];
  progress: { completed: number; total: number; percentage: number };
}

export function ComplianceChecklist({ compliance }: { compliance: ComplianceData }) {
  const t = useTranslations('aiSystems');

  return (
    <div>
      {/* Progress bar */}
      <div className="mb-4">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('complianceProgress')}</span>
          <span className="font-medium">{compliance.progress.percentage}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-muted">
          <div
            className="h-2 rounded-full bg-primary transition-all"
            style={{ width: `${compliance.progress.percentage}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {compliance.progress.completed} / {compliance.progress.total} {t('itemsCompleted')}
        </p>
      </div>

      {/* Checklist items */}
      <ul className="space-y-3">
        {compliance.checklist.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-3 rounded-md border p-3"
          >
            <div
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${
                item.completed
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {item.completed ? '\u2713' : ''}
            </div>
            <div>
              <p className={`text-sm font-medium ${item.completed ? 'line-through opacity-60' : ''}`}>
                {item.title}
              </p>
              <p className="text-xs text-muted-foreground">{item.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
