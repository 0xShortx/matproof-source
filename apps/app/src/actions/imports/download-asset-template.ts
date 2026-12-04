'use server';

import { authActionClient } from '@/actions/safe-action';
import { buildTemplateXlsx } from '@/lib/imports/build-template';
import { z } from 'zod';

export const downloadAssetTemplateAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({ name: 'download-asset-template', track: { event: 'download-asset-template', channel: 'server' } })
  .action(async () => {
    return buildTemplateXlsx({
      sheetName: 'Assets',
      headers: [
        'code',
        'name',
        'description',
        'type',
        'informationDomain',
        'confidentialityRating',
        'integrityRating',
        'availabilityRating',
        'confidentialityJustification',
        'integrityJustification',
        'availabilityJustification',
      ],
      examples: [
        {
          code: 'GP001',
          name: 'Produktion',
          description:
            'Produktion der Kunststoffartikel — Materialbereitstellung bis Einlagerung, Transportwege, Fertigung, Verpackung.',
          type: 'Geschäftsprozess',
          informationDomain: 'IV-01',
          confidentialityRating: 'hoch',
          integrityRating: 'sehr hoch',
          availabilityRating: 'sehr hoch',
          confidentialityJustification:
            'Software-Entwicklung für die Produktion — Vertraulichkeit hoch.',
          integrityJustification:
            'Manipulierte Daten verändern die Produktion → 50.000 – 500.000 € Schaden.',
          availabilityJustification:
            'Ausfall >2h: Finanzieller Schaden >500k€ + Imageschaden.',
        },
        {
          code: 'SRV-ERP-01',
          name: 'ERP-Server',
          description: 'ERP-Server für Produktionsplanung, Disposition, Auftragsabwicklung.',
          type: 'IT-System',
          informationDomain: 'IV-01',
          confidentialityRating: 'hoch',
          integrityRating: 'sehr hoch',
          availabilityRating: 'sehr hoch',
          confidentialityJustification: '',
          integrityJustification: '',
          availabilityJustification: '',
        },
        {
          code: 'GP002',
          name: 'Angebotswesen',
          description: 'Kundenanfragen verarbeiten. Anfragen formlos per E-Mail oder Fax; Angebote schriftlich.',
          type: 'Geschäftsprozess',
          informationDomain: 'IV-02',
          confidentialityRating: 'normal',
          integrityRating: 'normal',
          availabilityRating: 'normal',
          confidentialityJustification: 'Personenbezogene Daten — besonderer Schutz erforderlich.',
          integrityJustification: 'Fehlerhafte Daten werden schnell erkannt und behoben.',
          availabilityJustification: 'Ausfall >24h akzeptabel; manuelle Überbrückung möglich.',
        },
      ],
    });
  });
