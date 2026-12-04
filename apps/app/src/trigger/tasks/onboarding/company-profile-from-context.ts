import { steps } from '@/app/[locale]/(app)/setup/lib/constants';

/**
 * Company profile for the NIS2 classification and GDPR DPIA tasks.
 *
 * Onboarding saves its answers as Context rows (question + answer), see
 * complete-onboarding.ts. `Onboarding.companyDetails` is not written by the
 * current flow, so reading only that field sent the AI nothing but the company
 * name and website. The question strings come from the setup step definitions,
 * so a reworded question cannot silently break this mapping.
 */

type ContextRow = { question: string; answer: string | null };

type LegacyCompanyDetails = Record<string, unknown> | null | undefined;

export type CompanyProfile = {
  description: string | null;
  industry: string | null;
  teamSize: string | null;
  dataTypes: string[];
  infrastructure: string[];
};

const MAX_DATA_TYPES = 25;
const MAX_INFRASTRUCTURE = 30;

function questionFor(key: (typeof steps)[number]['key']): string {
  const question = steps.find((step) => step.key === key)?.question;
  if (!question) throw new Error(`Onboarding step "${String(key)}" has no question`);
  return question;
}

export const ONBOARDING_PROFILE_QUESTIONS = {
  description: questionFor('describe'),
  industry: questionFor('industry'),
  teamSize: questionFor('teamSize'),
  dataTypes: questionFor('dataTypes'),
  hosting: questionFor('infrastructure'),
  software: questionFor('software'),
} as const;

function clean(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Splits a multi-select answer ("AWS, GCP" or a JSON array) into a list. */
export function splitList(value: unknown, max: number): string[] {
  let items: unknown[] = [];
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = trimmed.split(/[,;\n]+/);
      }
    } else {
      items = trimmed.split(/[,;\n]+/);
    }
  }
  return items
    .map((item) =>
      typeof item === 'string'
        ? item.trim()
        : item && typeof item === 'object' && 'name' in item
          ? String((item as { name: unknown }).name ?? '').trim()
          : '',
    )
    .filter((item) => item.length > 0)
    .slice(0, max);
}

export function companyProfileFromContext(
  rows: ContextRow[],
  legacy?: LegacyCompanyDetails,
): CompanyProfile {
  const answer = (question: string): string | null =>
    clean(rows.find((row) => row.question === question)?.answer);

  const dataTypes = splitList(answer(ONBOARDING_PROFILE_QUESTIONS.dataTypes), MAX_DATA_TYPES);
  const infrastructure = [
    ...splitList(answer(ONBOARDING_PROFILE_QUESTIONS.hosting), MAX_INFRASTRUCTURE),
    ...splitList(answer(ONBOARDING_PROFILE_QUESTIONS.software), MAX_INFRASTRUCTURE),
  ].slice(0, MAX_INFRASTRUCTURE);

  return {
    description:
      answer(ONBOARDING_PROFILE_QUESTIONS.description) ??
      clean(legacy?.companyDescription) ??
      clean(legacy?.describe),
    industry: answer(ONBOARDING_PROFILE_QUESTIONS.industry) ?? clean(legacy?.industry),
    teamSize: answer(ONBOARDING_PROFILE_QUESTIONS.teamSize) ?? clean(legacy?.teamSize),
    dataTypes: dataTypes.length > 0 ? dataTypes : splitList(legacy?.dataTypes, MAX_DATA_TYPES),
    infrastructure:
      infrastructure.length > 0
        ? infrastructure
        : splitList(legacy?.infrastructure, MAX_INFRASTRUCTURE),
  };
}

/** Names of profile fields that ended up empty, for logging without answer text. */
export function emptyProfileFields(profile: CompanyProfile): string[] {
  return (Object.keys(profile) as Array<keyof CompanyProfile>).filter((key) => {
    const value = profile[key];
    return Array.isArray(value) ? value.length === 0 : value === null;
  });
}
