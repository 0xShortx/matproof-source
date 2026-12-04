import { z } from 'zod';
import { evidenceFormFileSchema } from './file-schema';
import type { EvidenceFormType } from './form-types';

const required = (label?: string) => {
  const msg = label ? `${label} is required` : 'This field is required';
  return z.string({ error: msg }).min(1, msg);
};

const requiredTrimmed = (label?: string) => {
  const msg = label ? `${label} is required` : 'This field is required';
  return z.string({ error: msg }).trim().min(1, msg);
};

const meetingDataSchema = z.object({
  submissionDate: required('Submission date'),
  attendees: required('Attendees'),
  date: required('Meeting date'),
  meetingMinutes: required('Meeting minutes'),
  meetingMinutesApprovedBy: required('Approved by'),
  approvedDate: required('Approved date'),
});

const accessRequestDataSchema = z.object({
  submissionDate: required('Submission date'),
  userName: required('User name'),
  accountsNeeded: required('Accounts needed'),
  permissionsNeeded: z.enum(['read', 'write', 'admin'], {
    error: 'Please select a permissions level',
  }),
  reasonForRequest: required('Reason for request'),
  accessGrantedBy: required('Access granted by'),
  dateAccessGranted: required('Date access granted'),
});

const whistleblowerReportDataSchema = z.object({
  submissionDate: required('Submission date'),
  incidentDate: required('Incident date'),
  complaintDetails: required('Complaint details'),
  individualsInvolved: required('Individuals involved'),
  evidence: required('Evidence'),
  evidenceFile: evidenceFormFileSchema.optional(),
});

const penetrationTestDataSchema = z.object({
  submissionDate: required('Submission date'),
  testDate: required('Test date'),
  vendorName: required('Vendor name'),
  summary: required('Summary of findings'),
  pentestReport: evidenceFormFileSchema,
});

const rbacMatrixRowSchema = z.object({
  system: requiredTrimmed('System'),
  roleName: requiredTrimmed('Role name'),
  permissionsScope: requiredTrimmed('Permissions / Scope'),
  approvedBy: requiredTrimmed('Approved by'),
  lastReviewed: requiredTrimmed('Last reviewed'),
});

const rbacMatrixDataSchema = z.object({
  submissionDate: required('Submission date'),
  matrixRows: z.array(rbacMatrixRowSchema).min(1, 'At least one RBAC entry is required'),
});

const infrastructureInventoryRowSchema = z.object({
  assetId: requiredTrimmed('Asset ID'),
  systemType: requiredTrimmed('System type'),
  environment: requiredTrimmed('Environment'),
  location: z.string().trim().optional(),
  assignedOwner: requiredTrimmed('Assigned owner'),
  lastReviewed: requiredTrimmed('Last reviewed'),
});

const infrastructureInventoryDataSchema = z.object({
  submissionDate: required('Submission date'),
  inventoryRows: z
    .array(infrastructureInventoryRowSchema)
    .min(1, 'At least one infrastructure asset is required'),
});

const employeePerformanceEvaluationDataSchema = z.object({
  submissionDate: required('Submission date'),
  employeeName: requiredTrimmed('Employee name'),
  manager: requiredTrimmed('Manager'),
  reviewPeriodTo: required('Review period end date'),
  overallRating: z.enum(['needs-improvement', 'meets-expectations', 'exceeds-expectations'], {
    error: 'Please select an overall rating',
  }),
  managerComments: requiredTrimmed('Manager comments'),
  managerSignature: requiredTrimmed('Manager signature'),
  managerSignatureDate: required('Manager signature date'),
});

/**
 * A Confluence page used as evidence for a control.
 *
 * The customer keeps authoring in Confluence. We hold a snapshot taken when the
 * evidence was approved, plus a live link. The snapshot is what an auditor
 * relies on: it still answers "what did your policy say in August" after the
 * page has been edited, restricted or deleted.
 *
 * Submissions of this type are created by the Confluence integration, never
 * typed in by hand. See `plan-confluence-evidence-2026-08-11.md`.
 */

/** Snapshot bodies above this are stored truncated, with the live link as the fallback. */
export const CONFLUENCE_SNAPSHOT_MAX_CHARS = 400_000;

const cappedSnapshot = (label: string) =>
  z
    .string()
    .max(
      CONFLUENCE_SNAPSHOT_MAX_CHARS,
      `${label} exceeds ${CONFLUENCE_SNAPSHOT_MAX_CHARS} characters and must be truncated before it is stored`,
    )
    .optional();

const isoTimestamp = (label: string) =>
  z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    error: `${label} must be an ISO 8601 timestamp`,
  });

/**
 * What happens when the customer edits the page after approval. Chosen per link.
 *
 * Default is `require_reapproval`. Quieter is not better when the question is
 * whether your evidence still says what it said.
 */
export const confluenceOnSourceChangeValues = ['auto', 'require_reapproval'] as const;

/**
 * Whether the source page is still there.
 *
 * `deleted` and `unreachable` are kept apart on purpose: a deleted page is the
 * customer's decision, an unreachable one usually means our token lost access.
 * Neither fails the control, because the snapshot is the evidence.
 */
export const confluenceSourceStateValues = [
  'live',
  'changed',
  'deleted',
  'unreachable',
] as const;

/**
 * Version metadata is kept for the life of the submission even after the
 * snapshot body is pruned by retention. It is the audit trail, and it is cheap.
 */
const confluenceHistoryEntrySchema = z.object({
  version: z.number().int().nonnegative(),
  recordedAt: isoTimestamp('History timestamp'),
  event: z.enum(['approved', 'changed', 'reapproved', 'deleted', 'unreachable', 'pruned']),
  note: z.string().optional(),
});

const confluencePageDataSchema = z.object({
  submissionDate: required('Submission date'),
  pageId: requiredTrimmed('Page ID'),
  spaceKey: requiredTrimmed('Space key'),
  title: requiredTrimmed('Page title'),
  url: requiredTrimmed('Page URL'),
  /** Confluence page version at the time the snapshot was taken. */
  version: z.number().int().nonnegative(),
  /** Sanitised HTML. Absent once retention has pruned the body. */
  snapshotHtml: cappedSnapshot('Snapshot HTML'),
  /** Plain text of the same snapshot, for search and for export. */
  snapshotText: cappedSnapshot('Snapshot text'),
  snapshotTakenAt: isoTimestamp('Snapshot timestamp'),
  /** Set when retention removed the body. The metadata below stays. */
  snapshotPrunedAt: isoTimestamp('Snapshot pruned timestamp').optional(),
  snapshotTruncated: z.boolean().optional(),
  onSourceChange: z.enum(confluenceOnSourceChangeValues).default('require_reapproval'),
  sourceState: z.enum(confluenceSourceStateValues).default('live'),
  sourceCheckedAt: isoTimestamp('Source check timestamp').optional(),
  history: z.array(confluenceHistoryEntrySchema).default([]),
});

export type ConfluencePageEvidenceData = z.infer<typeof confluencePageDataSchema>;
export type ConfluenceOnSourceChange = (typeof confluenceOnSourceChangeValues)[number];
export type ConfluenceSourceState = (typeof confluenceSourceStateValues)[number];

export const evidenceFormSubmissionSchemaMap = {
  meeting: meetingDataSchema,
  'board-meeting': meetingDataSchema,
  'it-leadership-meeting': meetingDataSchema,
  'risk-committee-meeting': meetingDataSchema,
  'access-request': accessRequestDataSchema,
  'whistleblower-report': whistleblowerReportDataSchema,
  'penetration-test': penetrationTestDataSchema,
  'rbac-matrix': rbacMatrixDataSchema,
  'infrastructure-inventory': infrastructureInventoryDataSchema,
  'employee-performance-evaluation': employeePerformanceEvaluationDataSchema,
  'confluence-page': confluencePageDataSchema,
} as const satisfies Record<EvidenceFormType, z.ZodTypeAny>;
