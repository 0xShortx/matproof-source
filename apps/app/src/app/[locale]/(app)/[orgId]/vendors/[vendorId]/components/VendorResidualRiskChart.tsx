'use client';

import { RiskMatrixChart } from '@/components/risks/charts/RiskMatrixChart';
import type { Vendor } from '@db';
import { useTranslations } from 'next-intl';
import { updateVendorResidualRisk } from '../actions/update-vendor-residual-risk';

interface ResidualRiskChartProps {
  vendor: Vendor;
}

export function VendorResidualRiskChart({ vendor }: ResidualRiskChartProps) {
  const t = useTranslations('vendors');
  return (
    <RiskMatrixChart
      title={t('residualRisk')}
      description={t('selectResidualRiskLevel')}
      riskId={vendor.id}
      activeLikelihood={vendor.residualProbability}
      activeImpact={vendor.residualImpact}
      saveAction={async ({ id, probability, impact }) => {
        return updateVendorResidualRisk({
          vendorId: id,
          residualProbability: probability,
          residualImpact: impact,
        });
      }}
    />
  );
}
