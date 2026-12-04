'use server';

import { authActionClient } from '@/actions/safe-action';
import { buildTemplateXlsx } from '@/lib/imports/build-template';
import { z } from 'zod';

export const downloadInformationDomainTemplateAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'download-information-domain-template',
    track: { event: 'download-information-domain-template', channel: 'server' },
  })
  .action(async () => {
    return buildTemplateXlsx({
      sheetName: 'Informationsverbund',
      headers: ['code', 'name', 'description'],
      examples: [
        {
          code: 'IV-01',
          name: 'Kerngeschäft',
          description:
            'ISMS-Geltungsbereich für die produktiven Geschäftsprozesse — Produktion, Auftragsabwicklung, Disposition, IT-Betrieb.',
        },
        {
          code: 'IV-02',
          name: 'Verwaltung',
          description: 'Unterstützende Prozesse — Personalverwaltung, Einkauf, Angebotswesen.',
        },
      ],
    });
  });
