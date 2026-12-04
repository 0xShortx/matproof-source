'use client';

import { Button } from '@matproof/ui/button';
import { Download } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { exportRegisterAction } from '../actions/export-register-action';
import type { RegisterVendor } from '../data/queries';

function formatDate(date: Date | null): string {
  if (!date) return '';
  return new Date(date).toISOString().split('T')[0];
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function vendorsToCsv(vendors: RegisterVendor[], t: (key: string) => string, tc: (key: string) => string): string {
  const headers = [
    tc('name'),
    t('criticality'),
    t('providerCountry'),
    t('leiCode'),
    t('csvServicesProvided'),
    t('contractStartDate'),
    t('contractEndDate'),
    t('dataProcessingCountry'),
    t('subOutsourcing'),
    t('exitStrategyStatus'),
    t('auditRights'),
  ];

  const rows = vendors.map((v) => [
    escapeCSV(v.name),
    v.criticality,
    v.providerCountry ?? '',
    v.leiCode ?? '',
    escapeCSV(v.servicesProvided ?? ''),
    formatDate(v.contractStartDate),
    formatDate(v.contractEndDate),
    v.dataProcessingCountry ?? '',
    v.hasSubOutsourcing ? tc('yes') : tc('no'),
    v.exitStrategyStatus.replace('_', ' '),
    v.hasAuditRights ? tc('yes') : tc('no'),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function ExportCsvButton() {
  const t = useTranslations('vendors');
  const tc = useTranslations('common');

  const exportAction = useAction(exportRegisterAction, {
    onSuccess: ({ data }) => {
      if (!data?.vendors) return;
      const csv = vendorsToCsv(data.vendors, t, tc);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dora-art28-register-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(t('registerExported'));
    },
    onError: () => {
      toast.error(t('failedToExportRegister'));
    },
  });

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => exportAction.execute({})}
      disabled={exportAction.status === 'executing'}
    >
      <Download className="mr-2 h-4 w-4" />
      {t('exportCsv')}
    </Button>
  );
}
