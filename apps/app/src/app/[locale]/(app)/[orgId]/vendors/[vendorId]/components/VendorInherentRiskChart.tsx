'use client';

import { RiskMatrixChart } from '@/components/risks/charts/RiskMatrixChart';
import type { Vendor } from '@db';
import { useTranslations } from 'next-intl';
import { updateVendorInherentRisk } from '../actions/update-vendor-inherent-risk';

interface InherentRiskChartProps {
  vendor: Vendor;
}

export function VendorInherentRiskChart({ vendor }: InherentRiskChartProps) {
  const t = useTranslations('vendors');
  return (
    <RiskMatrixChart
      title={t('inherentRisk')}
      description={t('selectInherentRiskLevel')}
      riskId={vendor.id}
      activeLikelihood={vendor.inherentProbability}
      activeImpact={vendor.inherentImpact}
      saveAction={async ({ id, probability, impact }) => {
        return updateVendorInherentRisk({
          vendorId: id,
          inherentProbability: probability,
          inherentImpact: impact,
        });
      }}
    />
  );
}
