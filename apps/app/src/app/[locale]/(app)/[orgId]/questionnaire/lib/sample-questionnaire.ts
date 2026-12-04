/**
 * Built-in sample questionnaire: common supplier security questions, so a new
 * trial user can try the AI answers without a file
 * (plan-activation-2026-11-21.md, A2). The questions are stored as normal
 * QuestionnaireQuestionAnswer rows and answered by the same auto-answer flow
 * as an uploaded file.
 */

export const SAMPLE_QUESTIONNAIRE_FILENAME = 'Sample supplier security questionnaire';
/** Marks the row as built-in (no file in S3). */
export const SAMPLE_QUESTIONNAIRE_FILE_TYPE = 'application/x-matproof-sample';

export const SAMPLE_QUESTIONNAIRE_QUESTIONS: readonly string[] = [
  'Do you have a documented information security policy that is approved by management and reviewed at least once a year?',
  'Who is responsible for information security in your organization?',
  'How do you control access to systems that hold customer data (for example role-based access, least privilege)?',
  'Do you review user access rights regularly, and remove access promptly when an employee leaves?',
  'Is multi-factor authentication (MFA) required for all employees, for remote access and for administrator accounts?',
  'Is customer data encrypted at rest? Please describe the encryption method.',
  'Is customer data encrypted in transit (for example TLS 1.2 or higher)?',
  'How often do you back up customer data, and do you test restoring from backups?',
  'Do you have a documented incident response plan, and how fast do you notify customers about a security incident that affects their data?',
  'Do you have a business continuity and disaster recovery plan, and when was it last tested?',
  'How do you assess and manage the security of your own suppliers and subcontractors?',
  'Do all employees complete security awareness training at onboarding and at least once a year?',
  'Do you log security-relevant events (logins, administrator actions, access to customer data), and how long do you keep the logs?',
  'How do you identify and fix vulnerabilities in your systems (patching, vulnerability scanning)?',
  'Do you perform penetration tests by an independent party? How often, and when was the last one?',
  'In which countries is customer data stored and processed?',
  'Do you process personal data in line with the GDPR, and will you sign a data processing agreement (DPA)?',
  'Do you use sub-processors for customer data, and do you inform customers before you add a new one?',
  'How do you secure laptops and other endpoint devices (disk encryption, antivirus, screen lock)?',
  'Do you hold a security certification or attestation (for example ISO 27001 or SOC 2), or do you plan to get one?',
];
