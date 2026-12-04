import type { EvidenceFormType } from './form-types';

export type EvidenceFormMatrixColumnDefinition = {
  key: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  description?: string;
};

export type EvidenceFormFieldDefinition = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'select' | 'file' | 'matrix';
  required: boolean;
  placeholder?: string;
  description?: string;
  options?: ReadonlyArray<{ label: string; value: string }>;
  accept?: string;
  columns?: ReadonlyArray<EvidenceFormMatrixColumnDefinition>;
  addRowLabel?: string;
};

export type EvidenceFormDefinition = {
  type: EvidenceFormType;
  title: string;
  description: string;
  category: string;
  submissionDateMode: 'custom' | 'auto';
  portalAccessible: boolean;
  fields: ReadonlyArray<EvidenceFormFieldDefinition>;
  optional?: boolean;
  /** Not shown as its own card in the evidence picker. Still creatable by hand. */
  hidden?: boolean;
  /**
   * Created by an integration, never typed in by hand. The "new submission"
   * route rejects these: the fields describe stored data, so a blank form would
   * produce a submission that claims a snapshot exists when none was taken.
   */
  systemManaged?: boolean;
};
