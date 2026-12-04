export * from './types';
export * from './tier1-screening';
export * from './vsme-basic';
export * from './full-due-diligence';
export * from './climate-specific';
export * from './communities-consumers';
export * from './general-disclosures';
export * from './own-operations-environment';

import { tier1ScreeningTemplate } from './tier1-screening';
import { vsmeBasicTemplate } from './vsme-basic';
import { fullDueDiligenceTemplate } from './full-due-diligence';
import { climateSpecificTemplate } from './climate-specific';
import { communitiesConsumersTemplate } from './communities-consumers';
import { generalDisclosuresTemplate } from './general-disclosures';
import { ownOperationsEnvironmentTemplate } from './own-operations-environment';
import type { QuestionnaireTemplate } from './types';

export const QUESTIONNAIRE_TEMPLATES: Record<QuestionnaireTemplate['type'], QuestionnaireTemplate> = {
  tier1_screening: tier1ScreeningTemplate,
  vsme_basic: vsmeBasicTemplate,
  full_due_diligence: fullDueDiligenceTemplate,
  climate_specific: climateSpecificTemplate,
  communities_consumers: communitiesConsumersTemplate,
  general_disclosures: generalDisclosuresTemplate,
  own_operations_environment: ownOperationsEnvironmentTemplate,
};
