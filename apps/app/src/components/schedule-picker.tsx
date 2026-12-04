'use client';

import type { TaskFrequency } from '@db';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import { useTranslations } from 'next-intl';

const FREQUENCIES: TaskFrequency[] = [
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'yearly',
];

/**
 * Per-automation cadence dropdown. Drives `BrowserAutomation.scheduleFrequency`,
 * `EvidenceAutomation.scheduleFrequency`, and `Task.integrationScheduleFrequency`.
 * The Trigger.dev scheduler reads these via isDueToday() to decide whether
 * to fire on each cron tick.
 */
export function SchedulePicker({
  value,
  onChange,
  disabled,
}: {
  value: TaskFrequency;
  onChange: (value: TaskFrequency) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('automations.schedule');
  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as TaskFrequency)}
      disabled={disabled}
    >
      <SelectTrigger>
        <SelectValue placeholder={t('pickerPlaceholder')}>
          {t(`frequency.${value}`)}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {FREQUENCIES.map((freq) => (
          <SelectItem key={freq} value={freq}>
            {t(`frequency.${freq}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
