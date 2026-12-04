'use server';

import { authActionClient } from '@/actions/safe-action';
import { buildTemplateXlsx } from '@/lib/imports/build-template';
import { z } from 'zod';

export const downloadRiskTemplateAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'download-risk-template',
    track: { event: 'download-risk-template', channel: 'server' },
  })
  .action(async () => {
    return buildTemplateXlsx({
      sheetName: 'Risikoregister',
      headers: [
        'externalId',
        'title',
        'description',
        'category',
        'department',
        'likelihood',
        'impact',
        'residualLikelihood',
        'residualImpact',
        'treatmentStrategy',
        'treatmentStrategyDescription',
        'status',
        'bsiThreatCodes',
      ],
      examples: [
        {
          externalId: 'R-2026-001',
          title: 'Ausfall Production Trading System',
          description:
            'Ausfall des Production-Trading-Servers verhindert Order-Eingang. Aktuelle Brutto-Bewertung: hoch.',
          category: 'operations',
          department: 'it',
          likelihood: 'possible',
          impact: 'severe',
          residualLikelihood: 'unlikely',
          residualImpact: 'major',
          treatmentStrategy: 'mitigate',
          treatmentStrategyDescription:
            'Multi-AZ Failover (AWS), 15 Minuten RTO, dokumentiert im BCM-Plan §4.2.',
          status: 'open',
          bsiThreatCodes: 'G 0.25, G 0.18',
        },
        {
          externalId: 'R-2026-002',
          title: 'Phishing-Angriff auf Compliance-Team',
          description:
            'Gezielter Phishing-Angriff auf das Compliance-Team mit Ziel Datenexfiltration.',
          category: 'people',
          department: 'gov',
          likelihood: 'likely',
          impact: 'major',
          residualLikelihood: 'possible',
          residualImpact: 'moderate',
          treatmentStrategy: 'mitigate',
          treatmentStrategyDescription:
            'Phishing-Training quartalsweise + MFA verpflichtend + DMARC-Reject.',
          status: 'open',
          bsiThreatCodes: 'G 0.42, G 0.32',
        },
      ],
    });
  });
