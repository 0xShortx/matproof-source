/**
 * CSRD Questionnaire Template Types
 *
 * These define the structure of questions sent to suppliers.
 * Templates are stored in code (not DB) — they are the source of truth
 * for what questions exist. Responses are stored in CsrdQuestionnaireResponse.
 */

export type QuestionType =
  | 'boolean'      // Yes/No
  | 'numeric'      // Number with unit
  | 'text'         // Free text
  | 'select'       // Single choice from list
  | 'multiselect'  // Multiple choices
  | 'date'         // Date picker
  | 'upload';      // File upload (evidence)

export interface QuestionnaireQuestion {
  /** Unique key within the questionnaire, maps to CsrdQuestionnaireResponse.questionKey */
  key: string;
  /** Full question text shown to the supplier */
  text: string;
  /** ESRS reference for auditor traceability */
  esrsRef: string;
  /** Type of answer expected */
  type: QuestionType;
  /** Unit of measurement for numeric answers */
  unit?: string;
  /** Available options for select/multiselect */
  options?: string[];
  /** Whether answer is required */
  required: boolean;
  /** Guidance text shown to supplier below the question */
  guidance?: string;
  /** Whether evidence upload is requested */
  evidenceRequested?: boolean;
}

export interface QuestionnaireTemplate {
  type: 'tier1_screening' | 'full_due_diligence' | 'vsme_basic' | 'climate_specific' | 'communities_consumers' | 'general_disclosures' | 'own_operations_environment';
  title: string;
  description: string;
  /** ESRS standard this template covers */
  esrsStandards: string[];
  /** Estimated time to complete (minutes) */
  estimatedMinutes: number;
  questions: QuestionnaireQuestion[];
}
