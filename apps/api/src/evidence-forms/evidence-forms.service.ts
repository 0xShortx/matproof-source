import { AttachmentsService } from '@/attachments/attachments.service';
import type { AuthContext } from '@/auth/types';
import { db } from '@matproof/db';
import type { EvidenceFormType as DbEvidenceFormType } from '@matproof/db';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Client, BUCKET_NAME } from '@/app/s3';
import { z } from 'zod';
import {
  evidenceFormDefinitionList,
  evidenceFormDefinitions,
  evidenceFormSubmissionSchemaMap,
  evidenceFormTypeSchema,
  type EvidenceFormFieldDefinition,
  type EvidenceFormType,
} from './evidence-forms.definitions';
import {
  toDbEvidenceFormType,
  toExternalEvidenceFormType,
} from './evidence-form-type-map';

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

const uploadSchema = z.object({
  formType: evidenceFormTypeSchema,
  fileName: z.string().min(1),
  fileType: z.string().min(1),
  fileData: z.string().min(1),
});

const uploadSubmissionBodySchema = z.object({
  fileName: z.string().min(1),
  fileType: z.string().min(1),
  fileData: z.string().min(1),
});

const reviewSchema = z.object({
  action: z.enum(['approved', 'rejected']),
  reason: z.string().trim().optional(),
});

const EVIDENCE_FORM_REVIEWER_ROLES = ['owner', 'admin', 'auditor'] as const;
const EVIDENCE_FORM_DELETE_ROLES = ['owner', 'admin'] as const;
const MAX_UPLOAD_FILE_SIZE_BYTES = 100 * 1024 * 1024;
const MAX_UPLOAD_BASE64_LENGTH = Math.ceil(MAX_UPLOAD_FILE_SIZE_BYTES / 3) * 4;
const SIGNED_URL_EXPIRY = 900; // 15 minutes

function toCsvRow(values: string[]): string {
  return values.map((value) => `"${value.replace(/"/g, '""')}"`).join(',');
}

function flattenValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (
      'fileName' in value &&
      typeof (value as Record<string, unknown>).fileName === 'string' &&
      'downloadUrl' in value &&
      typeof (value as Record<string, unknown>).downloadUrl === 'string'
    ) {
      return (value as Record<string, unknown>).downloadUrl as string;
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return value.toString();
  }
  return '';
}

function flattenMatrixRows(
  value: unknown,
  field: EvidenceFormFieldDefinition,
): string {
  if (!Array.isArray(value)) return '';
  const columns = Array.isArray(field.columns) ? field.columns : [];
  if (columns.length === 0) return JSON.stringify(value);
  return value
    .filter((row) => row && typeof row === 'object')
    .map((row) => {
      const rowRecord = row as Record<string, unknown>;
      return columns
        .map((column) => {
          const cellValue = rowRecord[column.key];
          const normalizedValue =
            typeof cellValue === 'string' ? cellValue : '';
          return `${column.label}: ${normalizedValue}`;
        })
        .join(' | ');
    })
    .join(' || ');
}

function normalizeSubmissionFormType<
  T extends { formType: DbEvidenceFormType },
>(submission: T): Omit<T, 'formType'> & { formType: EvidenceFormType } {
  return {
    ...submission,
    formType: toExternalEvidenceFormType(submission.formType) ?? 'meeting',
  };
}

@Injectable()
export class EvidenceFormsService {
  private readonly logger = new Logger(EvidenceFormsService.name);
  private s3Client: S3Client | null;
  private bucketName: string | undefined;

  constructor(private readonly attachmentsService: AttachmentsService) {
    this.s3Client = s3Client ?? null;
    this.bucketName = BUCKET_NAME;
  }

  private requireJwtUser(authContext: AuthContext): string {
    if (authContext.isApiKey || authContext.authType === 'api-key') {
      throw new UnauthorizedException(
        'This endpoint requires JWT authentication and does not support API key authentication',
      );
    }
    if (!authContext.userId) {
      throw new UnauthorizedException('Authenticated user session is required');
    }
    return authContext.userId;
  }

  /**
   * EvidenceSubmission.submittedById / reviewedById are foreign keys to Member
   * (not User). Writing a User id there violates the FK and 500s. memberId is
   * populated for session auth, which is the only way these forms are submitted.
   */
  private requireMemberId(authContext: AuthContext): string {
    if (!authContext.memberId) {
      throw new UnauthorizedException(
        'An organization membership is required to submit or review evidence forms',
      );
    }
    return authContext.memberId;
  }

  private requirePrivilegedEvidenceAccess(authContext: AuthContext): string {
    const userId = this.requireJwtUser(authContext);
    const roles = authContext.userRoles ?? [];
    const hasRequiredRole = EVIDENCE_FORM_REVIEWER_ROLES.some((role) =>
      roles.includes(role),
    );
    if (!hasRequiredRole) {
      throw new UnauthorizedException(
        `Access denied. Required one of roles: ${EVIDENCE_FORM_REVIEWER_ROLES.join(', ')}`,
      );
    }
    return userId;
  }

  private requireEvidenceDeleteAccess(authContext: AuthContext): string {
    const userId = this.requireJwtUser(authContext);
    const roles = authContext.userRoles ?? [];
    const canDelete = EVIDENCE_FORM_DELETE_ROLES.some((role) => roles.includes(role));

    if (!canDelete) {
      throw new UnauthorizedException(
        `Delete denied. Required one of roles: ${EVIDENCE_FORM_DELETE_ROLES.join(', ')}`,
      );
    }

    return userId;
  }

  /**
   * Walk submission data and regenerate fresh presigned URLs for any file fields.
   * File fields are objects with { fileKey, downloadUrl, fileName }.
   */
  private async refreshFileUrls(
    data: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const refreshed: Record<string, unknown> = { ...data };

    for (const [key, value] of Object.entries(refreshed)) {
      if (
        value &&
        typeof value === 'object' &&
        'fileKey' in value &&
        typeof (value as Record<string, unknown>).fileKey === 'string'
      ) {
        const fileObj = value as Record<string, unknown>;
        const freshUrl = await this.getPresignedUrl(
          fileObj.fileKey as string,
        );
        refreshed[key] = { ...fileObj, downloadUrl: freshUrl };
      }
    }

    return refreshed;
  }

  private decodeBase64File(fileData: string): Buffer {
    const normalized = fileData.trim();
    if (normalized.length === 0 || normalized.length % 4 !== 0) {
      throw new BadRequestException(
        'Invalid file data. Expected base64 string.',
      );
    }
    const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;
    if (!base64Pattern.test(normalized)) {
      throw new BadRequestException(
        'Invalid file data. Expected base64 string.',
      );
    }
    const fileBuffer = Buffer.from(normalized, 'base64');
    if (!fileBuffer.length) {
      throw new BadRequestException('File cannot be empty');
    }
    return fileBuffer;
  }

  private async uploadFileToS3(
    fileBuffer: Buffer,
    fileName: string,
    fileType: string,
    organizationId: string,
    formType: string,
  ): Promise<string> {
    if (!this.s3Client || !this.bucketName) {
      throw new InternalServerErrorException(
        'File upload service is not available',
      );
    }
    const timestamp = Date.now();
    const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const s3Key = `${organizationId}/evidence-forms/${formType}/${timestamp}-${sanitizedFileName}`;
    const putCommand = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: s3Key,
      Body: fileBuffer,
      ContentType: fileType,
    });
    await this.s3Client.send(putCommand);
    return s3Key;
  }

  private async getPresignedUrl(s3Key: string): Promise<string> {
    if (!this.s3Client || !this.bucketName) {
      return s3Key;
    }
    const getCommand = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: s3Key,
    });
    return getSignedUrl(this.s3Client, getCommand, {
      expiresIn: SIGNED_URL_EXPIRY,
    });
  }

  listForms() {
    return evidenceFormDefinitionList;
  }

  async getFormStatuses(organizationId: string) {
    const results = (await db.evidenceSubmission.groupBy({
      by: ['formType'],
      where: { organizationId },
      _max: { submittedAt: true },
    })) as { formType: DbEvidenceFormType; _max: { submittedAt: Date | null } }[];

    const statuses: Record<string, { lastSubmittedAt: string | null }> = {};
    for (const form of evidenceFormDefinitionList) {
      const match = results.find(
        (r) => r.formType === toDbEvidenceFormType(form.type),
      );
      statuses[form.type] = {
        lastSubmittedAt: match?._max.submittedAt?.toISOString() ?? null,
      };
    }
    return statuses;
  }

  async getFormWithSubmissions(params: {
    organizationId: string;
    authContext: AuthContext;
    formType: string;
    search?: string;
    limit?: string;
    offset?: string;
  }) {
    const { organizationId, formType } = params;
    this.requirePrivilegedEvidenceAccess(params.authContext);

    const parsedType = evidenceFormTypeSchema.safeParse(formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    const parsedQuery = listQuerySchema.safeParse({
      search: params.search,
      limit: params.limit,
      offset: params.offset,
    });
    if (!parsedQuery.success) {
      throw new BadRequestException(parsedQuery.error.flatten());
    }
    const query = parsedQuery.data;

    const submissions = await db.evidenceSubmission.findMany({
      where: {
        organizationId,
        formType: toDbEvidenceFormType(parsedType.data),
      },
      include: {
        submittedBy: {
          select: { id: true, user: { select: { name: true, email: true } } },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });

    const filtered = query.search
      ? submissions.filter((submission) => {
          const searchTarget = JSON.stringify(submission.data).toLowerCase();
          return searchTarget.includes(query.search!.toLowerCase());
        })
      : submissions;

    const paginated = filtered.slice(query.offset, query.offset + query.limit);

    const submissionsWithFreshUrls = await Promise.all(
      paginated.map(async (submission) => {
        const refreshedData = await this.refreshFileUrls(
          submission.data as Record<string, unknown>,
        );
        return normalizeSubmissionFormType({
          ...submission,
          data: refreshedData,
        });
      }),
    );

    return {
      form: evidenceFormDefinitions[parsedType.data],
      submissions: submissionsWithFreshUrls,
      total: filtered.length,
    };
  }

  async getSubmission(params: {
    organizationId: string;
    authContext: AuthContext;
    formType: string;
    submissionId: string;
  }) {
    this.requirePrivilegedEvidenceAccess(params.authContext);

    const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    const submission = await db.evidenceSubmission.findFirst({
      where: {
        id: params.submissionId,
        organizationId: params.organizationId,
        formType: toDbEvidenceFormType(parsedType.data),
      },
      include: {
        submittedBy: {
          select: { id: true, user: { select: { name: true, email: true } } },
        },
        reviewedBy: {
          select: { id: true, user: { select: { name: true, email: true } } },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    const refreshedData = await this.refreshFileUrls(
      submission.data as Record<string, unknown>,
    );

    return {
      form: evidenceFormDefinitions[parsedType.data],
      submission: normalizeSubmissionFormType({
        ...submission,
        data: refreshedData,
      }),
    };
  }

  async submitForm(params: {
    organizationId: string;
    formType: string;
    payload: unknown;
    authContext: AuthContext;
  }) {
    const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    const submitterMemberId = this.requireMemberId(params.authContext);

    const formDefinition = evidenceFormDefinitions[parsedType.data];
    const nowIso = new Date().toISOString();

    if (!params.payload || typeof params.payload !== 'object') {
      throw new BadRequestException('Submission payload must be an object');
    }

    const payloadObject: Record<string, unknown> = {
      ...(params.payload as Record<string, unknown>),
    };

    // Extract optional evidence classification fields before form validation
    const evidenceCategory = payloadObject.category as string | undefined;
    const evidenceValidUntil = payloadObject.validUntil as string | undefined;
    delete payloadObject.category;
    delete payloadObject.validUntil;

    if (formDefinition.submissionDateMode === 'auto') {
      payloadObject.submissionDate = nowIso;
    }

    const schema = evidenceFormSubmissionSchemaMap[parsedType.data];
    const parsedPayload = schema.safeParse(payloadObject);
    if (!parsedPayload.success) {
      const flattened = parsedPayload.error.flatten();
      const fieldErrors = Object.entries(flattened.fieldErrors)
        .map(([field, messages]) => {
          const msg =
            Array.isArray(messages) && messages.length > 0
              ? messages[0]
              : 'is required';
          return `${field}: ${msg}`;
        })
        .slice(0, 5);

      const message =
        fieldErrors.length > 0
          ? `Please fix the following: ${fieldErrors.join('; ')}`
          : 'Please fill in all required fields';

      throw new BadRequestException(message);
    }

    // Validate evidence category if provided
    const validCategories = ['documentation', 'operational', 'configuration', 'testing', 'certification', 'automated'] as const;
    const category = evidenceCategory && validCategories.includes(evidenceCategory as any)
      ? (evidenceCategory as (typeof validCategories)[number])
      : null;

    return await db.evidenceSubmission
      .create({
        data: {
          organizationId: params.organizationId,
          formType: toDbEvidenceFormType(parsedType.data),
          submittedById: submitterMemberId,
          data: parsedPayload.data,
          category,
          validUntil: evidenceValidUntil ? new Date(evidenceValidUntil) : null,
        },
        include: {
          submittedBy: {
            select: { id: true, user: { select: { name: true, email: true } } },
          },
        },
      })
      .then(normalizeSubmissionFormType);
  }

  async uploadSubmission(params: {
    organizationId: string;
    formType: string;
    authContext: AuthContext;
    payload: unknown;
  }) {
    const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    const submitterMemberId = this.requireMemberId(params.authContext);

    const parsed = uploadSubmissionBodySchema.safeParse(params.payload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    if (parsed.data.fileData.length > MAX_UPLOAD_BASE64_LENGTH) {
      throw new BadRequestException(
        `File exceeds the ${MAX_UPLOAD_FILE_SIZE_BYTES / (1024 * 1024)}MB limit`,
      );
    }

    const fileBuffer = this.decodeBase64File(parsed.data.fileData);
    if (fileBuffer.length > MAX_UPLOAD_FILE_SIZE_BYTES) {
      throw new BadRequestException(
        `File exceeds the ${MAX_UPLOAD_FILE_SIZE_BYTES / (1024 * 1024)}MB limit`,
      );
    }

    const fileKey = await this.uploadFileToS3(
      fileBuffer,
      parsed.data.fileName,
      parsed.data.fileType,
      params.organizationId,
      parsedType.data,
    );

    const downloadUrl = await this.getPresignedUrl(fileKey);

    return await db.evidenceSubmission
      .create({
        data: {
          organizationId: params.organizationId,
          formType: toDbEvidenceFormType(parsedType.data),
          submittedById: submitterMemberId,
          data: {
            submissionDate: new Date().toISOString(),
            evidenceFile: {
              fileName: parsed.data.fileName,
              fileKey,
              downloadUrl,
            },
          },
        },
        include: {
          submittedBy: {
            select: { id: true, user: { select: { name: true, email: true } } },
          },
        },
      })
      .then(normalizeSubmissionFormType);
  }

  async deleteSubmission(params: {
    organizationId: string;
    authContext: AuthContext;
    formType: string;
    submissionId: string;
  }) {
    this.requireEvidenceDeleteAccess(params.authContext);

    const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    const submission = await db.evidenceSubmission.findFirst({
      where: {
        id: params.submissionId,
        organizationId: params.organizationId,
        formType: toDbEvidenceFormType(parsedType.data),
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    await db.evidenceSubmission.delete({
      where: { id: params.submissionId },
    });

    return { success: true, id: params.submissionId };
  }

  async uploadFile(params: {
    organizationId: string;
    authContext: AuthContext;
    payload: unknown;
  }) {
    if (!params.authContext.userId) {
      throw new BadRequestException(
        'Authenticated user session is required to upload evidence files',
      );
    }

    const parsed = uploadSchema.safeParse(params.payload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    if (parsed.data.fileData.length > MAX_UPLOAD_BASE64_LENGTH) {
      throw new BadRequestException(
        `File exceeds the ${MAX_UPLOAD_FILE_SIZE_BYTES / (1024 * 1024)}MB limit`,
      );
    }

    const fileBuffer = this.decodeBase64File(parsed.data.fileData);
    if (fileBuffer.length > MAX_UPLOAD_FILE_SIZE_BYTES) {
      throw new BadRequestException(
        `File exceeds the ${MAX_UPLOAD_FILE_SIZE_BYTES / (1024 * 1024)}MB limit`,
      );
    }

    const fileKey = await this.uploadFileToS3(
      fileBuffer,
      parsed.data.fileName,
      parsed.data.fileType,
      params.organizationId,
      parsed.data.formType,
    );

    const downloadUrl = await this.getPresignedUrl(fileKey);

    return {
      fileName: parsed.data.fileName,
      fileKey,
      downloadUrl,
    };
  }

  async exportCsv(params: {
    organizationId: string;
    formType: string;
    authContext: AuthContext;
  }) {
    this.requirePrivilegedEvidenceAccess(params.authContext);

    const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    const formType: EvidenceFormType = parsedType.data;
    const form = evidenceFormDefinitions[formType];

    const submissions = (await db.evidenceSubmission.findMany({
      where: {
        organizationId: params.organizationId,
        formType: toDbEvidenceFormType(formType),
      },
      include: {
        submittedBy: {
          select: { user: { select: { name: true, email: true } } },
        },
      },
      orderBy: { submittedAt: 'desc' },
    })) as Array<{
      id: string;
      submittedAt: Date;
      data: unknown;
      submittedBy?: { user?: { name?: string | null; email?: string | null } } | null;
    }>;

    if (submissions.length === 0) {
      throw new BadRequestException(
        'No submissions available for export for this form',
      );
    }

    const headers = [
      'submissionId',
      'submissionDate',
      'submittedByName',
      'submittedByEmail',
      ...form.fields
        .filter((field) => field.key !== 'submissionDate')
        .map((field) => field.key),
    ];

    const rows = await Promise.all(
      submissions.map(async (submission) => {
        const data = submission.data as Record<string, unknown>;
        const fieldValues = await Promise.all(
          form.fields
            .filter((field) => field.key !== 'submissionDate')
            .map(async (field) => {
              const rawValue = data[field.key];
              if (
                rawValue &&
                typeof rawValue === 'object' &&
                'fileKey' in rawValue &&
                typeof (rawValue as Record<string, unknown>).fileKey === 'string'
              ) {
                return this.getPresignedUrl(
                  (rawValue as Record<string, unknown>).fileKey as string,
                );
              }
              if (field.type === 'matrix') {
                return flattenMatrixRows(rawValue, field);
              }
              return flattenValue(rawValue);
            }),
        );

        return [
          submission.id,
          typeof data.submissionDate === 'string'
            ? data.submissionDate
            : submission.submittedAt.toISOString(),
          submission.submittedBy?.user?.name ?? '',
          submission.submittedBy?.user?.email ?? '',
          ...fieldValues,
        ];
      }),
    );

    const csvLines = [toCsvRow(headers), ...rows.map((row) => toCsvRow(row as string[]))];
    return csvLines.join('\n');
  }

  async reviewSubmission(params: {
    organizationId: string;
    formType: string;
    submissionId: string;
    payload: unknown;
    authContext: AuthContext;
  }) {
    const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
    if (!parsedType.success) {
      throw new BadRequestException('Unsupported form type');
    }

    this.requirePrivilegedEvidenceAccess(params.authContext);
    const reviewerMemberId = this.requireMemberId(params.authContext);

    const parsed = reviewSchema.safeParse(params.payload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    if (parsed.data.action === 'rejected' && !parsed.data.reason) {
      throw new BadRequestException(
        'A reason is required when rejecting a submission',
      );
    }

    const submission = await db.evidenceSubmission.findFirst({
      where: {
        id: params.submissionId,
        organizationId: params.organizationId,
        formType: toDbEvidenceFormType(parsedType.data),
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.status !== 'pending') {
      throw new BadRequestException(
        'Submission must be pending to be reviewed',
      );
    }

    return await db.evidenceSubmission
      .update({
        where: { id: params.submissionId },
        data: {
          status: parsed.data.action,
          reviewedById: reviewerMemberId,
          reviewedAt: new Date(),
          reviewReason: parsed.data.reason,
        },
        include: {
          submittedBy: {
            select: { id: true, user: { select: { name: true, email: true } } },
          },
          reviewedBy: {
            select: { id: true, user: { select: { name: true, email: true } } },
          },
        },
      })
      .then(normalizeSubmissionFormType);
  }

  async getMySubmissions(params: {
    organizationId: string;
    authContext: AuthContext;
    formType?: string;
  }) {
    const submitterMemberId = this.requireMemberId(params.authContext);

    const where: Record<string, unknown> = {
      organizationId: params.organizationId,
      submittedById: submitterMemberId,
    };

    if (params.formType) {
      const parsedType = evidenceFormTypeSchema.safeParse(params.formType);
      if (!parsedType.success) {
        throw new BadRequestException('Unsupported form type');
      }
      where.formType = toDbEvidenceFormType(parsedType.data);
    }

    return await db.evidenceSubmission
      .findMany({
        where,
        include: {
          reviewedBy: {
            select: { id: true, user: { select: { name: true, email: true } } },
          },
        },
        orderBy: { submittedAt: 'desc' },
      })
      .then((submissions) => submissions.map(normalizeSubmissionFormType));
  }

  async getPendingSubmissionCount(params: {
    organizationId: string;
    authContext: AuthContext;
  }) {
    const submitterMemberId = this.requireMemberId(params.authContext);

    const count = await db.evidenceSubmission.count({
      where: {
        organizationId: params.organizationId,
        submittedById: submitterMemberId,
        status: 'pending',
      },
    });

    return { count };
  }
}
