import { generateAccessReviewTemplate } from './access-review';
import { generateBackupRestoreTestTemplate } from './backup-restore-test';
import { generateIncidentTabletopTemplate } from './incident-tabletop';
import { generateInfrastructureInventoryTemplate } from './infrastructure-inventory';
import { generateInternalSecurityAuditTemplate } from './internal-security-audit';
import { generateInternationalDataTransfersTemplate } from './international-data-transfers';
import { generatePerformanceEvaluationTemplate } from './performance-evaluation';
import { generateRbacMatrixTemplate } from './rbac-matrix';
import { generateThirdPartyRegisterTemplate } from './third-party-register';

export type TemplateFormat = 'xlsx' | 'docx';

export interface TemplateDefinition {
  id: string;
  format: TemplateFormat;
  filename: string;
  generator: () => Promise<Buffer>;
}

/**
 * Evidence template registry. Each entry becomes a downloadable file at
 * GET /v1/evidence-templates/:id.:format — e.g.
 *   https://app.matproof.com/api/v1/evidence-templates/access-review.xlsx
 *
 * These replace the 9 Google Sheet/Doc URLs that previously lived in
 * FrameworkEditorTaskTemplate seed data (pointing at Matproof's internal
 * Google account — customers couldn't own or copy them).
 */
export const TEMPLATES: Record<string, TemplateDefinition> = {
  'access-review': {
    id: 'access-review',
    format: 'xlsx',
    filename: 'access-review-log.xlsx',
    generator: generateAccessReviewTemplate,
  },
  'rbac-matrix': {
    id: 'rbac-matrix',
    format: 'xlsx',
    filename: 'rbac-matrix.xlsx',
    generator: generateRbacMatrixTemplate,
  },
  'infrastructure-inventory': {
    id: 'infrastructure-inventory',
    format: 'xlsx',
    filename: 'infrastructure-inventory.xlsx',
    generator: generateInfrastructureInventoryTemplate,
  },
  'internal-security-audit': {
    id: 'internal-security-audit',
    format: 'xlsx',
    filename: 'internal-security-audit.xlsx',
    generator: generateInternalSecurityAuditTemplate,
  },
  'third-party-register': {
    id: 'third-party-register',
    format: 'xlsx',
    filename: 'third-party-register.xlsx',
    generator: generateThirdPartyRegisterTemplate,
  },
  'international-data-transfers': {
    id: 'international-data-transfers',
    format: 'xlsx',
    filename: 'international-data-transfers.xlsx',
    generator: generateInternationalDataTransfersTemplate,
  },
  'incident-tabletop': {
    id: 'incident-tabletop',
    format: 'docx',
    filename: 'incident-response-tabletop.docx',
    generator: generateIncidentTabletopTemplate,
  },
  'backup-restore-test': {
    id: 'backup-restore-test',
    format: 'docx',
    filename: 'backup-restoration-test.docx',
    generator: generateBackupRestoreTestTemplate,
  },
  'performance-evaluation': {
    id: 'performance-evaluation',
    format: 'docx',
    filename: 'employee-performance-evaluation.docx',
    generator: generatePerformanceEvaluationTemplate,
  },
};

export function getTemplate(id: string): TemplateDefinition | undefined {
  return TEMPLATES[id];
}
