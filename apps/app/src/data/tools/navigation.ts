import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { z } from 'zod';

/**
 * Where things live in the app.
 *
 * The beta feedback was "Assistent hat nicht gewusst wo Tasks sind". The
 * assistant could read the data but could not say where the page was, so it
 * guessed. This table is the answer.
 *
 * Two things it must get right:
 *
 * 1. Evidence and tasks are the same page. The sidebar says "Evidence", the
 *    URL says `/tasks`. Both words are listed as synonyms so either question
 *    lands on the same row.
 * 2. Controls and the audit dashboard are hidden while Advanced Mode is off.
 *    That is intended behaviour, not a bug, so the tool reports the gate and
 *    names the setting instead of pretending the page does not exist.
 */
export function getNavigationTools() {
  return {
    findFeatureLocation,
  };
}

interface Destination {
  /** Path segment after `/{orgId}`. */
  segment: string;
  /** The label shown in the sidebar today. */
  label: string;
  /** Lower-case words that should reach this row, English and German. */
  synonyms: string[];
  /** True when the sidebar entry is hidden while Advanced Mode is off. */
  advancedMode?: boolean;
}

const DESTINATIONS: Destination[] = [
  {
    segment: 'tasks',
    label: 'Evidence',
    synonyms: [
      'evidence',
      'evidences',
      'nachweis',
      'nachweise',
      'task',
      'tasks',
      'aufgabe',
      'aufgaben',
      'todo',
      'todos',
      'to-do',
    ],
  },
  {
    segment: 'controls',
    label: 'Controls',
    synonyms: ['control', 'controls', 'kontrolle', 'kontrollen', 'massnahme', 'maßnahmen'],
    advancedMode: true,
  },
  {
    segment: 'policies',
    label: 'Policies',
    synonyms: ['policy', 'policies', 'richtlinie', 'richtlinien', 'dokumentation'],
  },
  {
    segment: 'frameworks',
    label: 'Overview',
    synonyms: ['framework', 'frameworks', 'overview', 'übersicht', 'uebersicht', 'dashboard'],
  },
  {
    segment: 'risk',
    label: 'Risks',
    synonyms: ['risk', 'risks', 'risiko', 'risiken', 'risikoregister'],
  },
  {
    segment: 'vendors',
    label: 'Vendors',
    synonyms: [
      'vendor',
      'vendors',
      'lieferant',
      'lieferanten',
      'supplier',
      'suppliers',
      'third party',
      'dienstleister',
      'outsourcing',
      'auslagerung',
      'auslagerungen',
    ],
  },
  {
    segment: 'incidents',
    label: 'Incidents',
    synonyms: ['incident', 'incidents', 'vorfall', 'vorfälle', 'vorfaelle', 'störung', 'breach'],
  },
  {
    segment: 'findings',
    label: 'Findings',
    synonyms: ['finding', 'findings', 'feststellung', 'feststellungen', 'gap', 'gaps', 'mangel'],
  },
  {
    segment: 'audit-programs',
    label: 'Audit Programs',
    synonyms: ['audit program', 'audit programs', 'auditprogramm', 'audit plan', 'auditplan'],
  },
  {
    segment: 'audit-dashboard',
    label: 'Audit Dashboard',
    synonyms: ['audit dashboard', 'audit overview'],
    advancedMode: true,
  },
  {
    segment: 'audit-reports',
    label: 'Audit Reports',
    synonyms: ['audit report', 'audit reports', 'auditbericht', 'auditberichte'],
  },
  {
    segment: 'audit-trail',
    label: 'Audit Trail',
    synonyms: ['audit trail', 'audit log', 'protokoll', 'historie'],
  },
  {
    segment: 'documents',
    label: 'Documents',
    synonyms: ['document', 'documents', 'dokument', 'dokumente', 'datei', 'dateien'],
  },
  {
    segment: 'people/all',
    label: 'People',
    synonyms: ['people', 'person', 'employee', 'employees', 'mitarbeiter', 'team'],
  },
  {
    segment: 'integrations',
    label: 'Integrations',
    synonyms: ['integration', 'integrations', 'integrationen', 'connect', 'verbindung'],
  },
  {
    segment: 'trust',
    label: 'Trust Portal',
    synonyms: ['trust', 'trust portal', 'trust center', 'vertrauensportal'],
  },
  {
    segment: 'knowledge-base',
    label: 'Knowledge Base',
    synonyms: ['knowledge base', 'wissensdatenbank', 'kontext', 'context'],
  },
  {
    segment: 'ai-systems',
    label: 'AI Systems',
    synonyms: ['ai system', 'ai systems', 'ki-system', 'ki-systeme', 'ai act', 'euaiact'],
  },
  {
    segment: 'products',
    label: 'Products',
    synonyms: ['product', 'products', 'produkt', 'produkte', 'sbom', 'cra'],
  },
  {
    segment: 'questionnaire',
    label: 'Questionnaire',
    synonyms: ['questionnaire', 'fragebogen', 'assessment'],
  },
  {
    segment: 'settings',
    label: 'Settings',
    synonyms: ['setting', 'settings', 'einstellung', 'einstellungen', 'advanced mode'],
  },
];

export const findFeatureLocation = {
  description:
    'Find where a feature lives in the app and return its URL and its menu label. ' +
    'Call this whenever the user asks where something is, how to get to a page, or why a ' +
    'menu entry is missing. It knows that "tasks" and "evidence" are the same page.',
  inputSchema: z.object({
    query: z
      .string()
      .describe('What the user is looking for, for example "tasks", "Lieferanten" or "controls"'),
  }),
  execute: async ({ query }: { query: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });
    const organizationId = session?.session.activeOrganizationId;

    if (!organizationId) {
      return { error: 'Unauthorized' };
    }

    const needle = query.trim().toLowerCase();
    if (!needle) {
      return { matches: [], message: 'Empty query' };
    }

    const scored = DESTINATIONS.map((destination) => {
      const exact = destination.synonyms.includes(needle);
      const partial = destination.synonyms.some(
        (word) => word.includes(needle) || needle.includes(word),
      );
      return { destination, score: exact ? 2 : partial ? 1 : 0 };
    })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      return {
        matches: [],
        message: `No page matches "${query}". Do not guess a URL; say you are not sure.`,
      };
    }

    const organization = await db.organization.findUnique({
      where: { id: organizationId },
      select: { advancedModeEnabled: true },
    });
    const advancedModeEnabled = organization?.advancedModeEnabled ?? false;

    const matches = scored.slice(0, 3).map(({ destination }) => {
      const hidden = Boolean(destination.advancedMode) && !advancedModeEnabled;
      return {
        label: destination.label,
        url: `/${organizationId}/${destination.segment}`,
        hiddenFromMenu: hidden,
        ...(hidden
          ? {
              note:
                `The page works, but its sidebar entry is hidden because Advanced Mode is off. ` +
                `Turn it on under Settings, or open the URL directly.`,
            }
          : {}),
      };
    });

    return { matches };
  },
};
