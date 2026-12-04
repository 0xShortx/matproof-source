'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { useTranslations } from 'next-intl';

export function DurationPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  const t = useTranslations('trust');

  const DURATION_OPTIONS = [
    { value: 7, label: t('duration7days') },
    { value: 30, label: t('duration30days') },
    { value: 60, label: t('duration60days') },
    { value: 90, label: t('duration90days') },
    { value: 180, label: t('duration6months') },
    { value: 365, label: t('duration1year') },
  ];

  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {DURATION_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={String(option.value)}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
