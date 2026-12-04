import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditLogEntityType, db, Prisma } from '@matproof/db';
import { Observable, from, switchMap, tap } from 'rxjs';
import {
  PERMISSIONS_KEY,
  type RequiredPermission,
} from '../auth/require-permission.decorator';
import { AuthenticatedRequest } from '../auth/types';
import * as Sentry from '@sentry/nestjs';
import { computeRowHash, AUDIT_CHAIN_LOCK_NS } from './audit-hash';
import { AUDIT_READ_KEY, SKIP_AUDIT_LOG_KEY } from './skip-audit-log.decorator';
import {
  MEMBER_REF_FIELDS,
  MUTATION_METHODS,
  RESOURCE_TO_ENTITY_TYPE,
} from './audit-log.constants';
import {
  type AuditContextOverride,
  type ChangesRecord,
  buildChanges,
  buildDescription,
  extractCommentContext,
  extractDownloadDescription,
  extractEntityId,
  extractFindingDescription,
  extractPolicyActionDescription,
  extractVersionDescription,
} from './audit-log.utils';
import {
  buildRelationMappingChanges,
  fetchCurrentValues,
  resolveMemberNames,
} from './audit-log.resolvers';

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditLogInterceptor.name);

  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const method = request.method;

    const isAuditRead = this.reflector.getAllAndOverride<boolean>(
      AUDIT_READ_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!MUTATION_METHODS.has(method) && !isAuditRead) {
      return next.handle();
    }

    if (this.shouldSkip(context)) {
      return next.handle();
    }

    const requiredPermissions =
      this.reflector.getAllAndOverride<RequiredPermission[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);

    if (!requiredPermissions?.length) {
      return next.handle();
    }

    const { organizationId, userId, memberId } = request;
    if (!organizationId || !userId) {
      return next.handle();
    }

    const { resource, actions } = requiredPermissions[0];
    const METHOD_TO_ACTION: Record<string, string> = {
      POST: 'create',
      GET: 'read',
      PATCH: 'update',
      PUT: 'update',
      DELETE: 'delete',
    };
    const action = METHOD_TO_ACTION[method] ?? actions[0];

    if (resource === 'audit') {
      return next.handle();
    }

    const requestBody = (request as any).body as
      | Record<string, unknown>
      | undefined;
    const entityId = (request as any).params?.id as string | undefined;
    const isUpdate =
      (method === 'PATCH' || method === 'PUT') && requestBody && entityId;

    const safePreFlightPromise = this.preflight(
      request.url,
      method,
      resource,
      requestBody,
      entityId,
      isUpdate ? Object.keys(requestBody) : null,
    ).catch((err) => {
      this.logger.error('Audit preflight failed, proceeding without pre-flight data', err);
      return { previousValues: null, memberNames: {} as Record<string, string>, relationMappingResult: null };
    });

    return from(safePreFlightPromise).pipe(
      switchMap(({ previousValues, memberNames, relationMappingResult }) =>
        next.handle().pipe(
          tap({
            next: (responseBody) => {
              const commentCtx = extractCommentContext(
                request.url,
                method,
                requestBody,
              );

              let changes: ChangesRecord | null;
              const versionDesc = extractVersionDescription(
                request.url,
                method,
                responseBody,
                requestBody,
              );
              const downloadDesc = extractDownloadDescription(
                request.url,
                method,
              );
              const policyActionDesc = extractPolicyActionDescription(
                request.url,
                method,
                requestBody,
              );
              const findingDesc = extractFindingDescription(
                request.url,
                method,
                resource,
                (request as { userRoles?: string[] }).userRoles,
              );
              let descriptionOverride: string | null =
                versionDesc ?? downloadDesc ?? policyActionDesc ?? findingDesc;

              const isAutomationUpdate = policyActionDesc && /automations/.test(request.url) && method === 'PATCH';
              const isAttachmentAction = policyActionDesc && /attachments/.test(request.url);

              if (commentCtx || versionDesc || (policyActionDesc && !isAutomationUpdate && !isAttachmentAction)) {
                const note = requestBody?.comment || requestBody?.changelog;
                const noteLabel = requestBody?.changelog ? 'changelog' : 'reason';
                changes = note && typeof note === 'string'
                  ? { [noteLabel]: { previous: null, current: note } }
                  : null;
              } else if (isAttachmentAction) {
                const attachmentChanges: ChangesRecord = {};
                const fileName = requestBody?.fileName || (responseBody && typeof responseBody === 'object' ? (responseBody as Record<string, unknown>).fileName : null);
                const fileType = requestBody?.fileType || (responseBody && typeof responseBody === 'object' ? (responseBody as Record<string, unknown>).fileType : null);
                if (fileName) attachmentChanges.file = { previous: null, current: fileName };
                if (fileType) attachmentChanges.type = { previous: null, current: fileType };
                changes = Object.keys(attachmentChanges).length > 0 ? attachmentChanges : null;
              } else if (relationMappingResult) {
                changes = relationMappingResult.changes;
                descriptionOverride ??= relationMappingResult.description;
              } else {
                changes = requestBody
                  ? buildChanges(requestBody, previousValues, memberNames)
                  : null;
              }

              void this.persist(
                organizationId,
                userId,
                memberId,
                method,
                request.url,
                resource,
                action,
                request,
                responseBody,
                changes,
                commentCtx,
                descriptionOverride,
              ).catch((err) => {
                // An action succeeded but its audit record could not be written.
                // Surface loudly — a silent gap undermines the trail's integrity.
                this.logger.error('Failed to create audit log entry', err);
                Sentry.captureException(err, {
                  tags: { subsystem: 'audit-log', integrity: 'write-failure' },
                });
                if (process.env.AUDIT_STRICT === 'true') {
                  // Opt-in: rethrow so regulated tenants can wire alerting on
                  // unhandled rejections. (Does not fail the user request, which
                  // already completed off this fire-and-forget path.)
                  throw err;
                }
              });
            },
          }),
        ),
      ),
    );
  }

  private shouldSkip(context: ExecutionContext): boolean {
    return !!this.reflector.getAllAndOverride<boolean>(SKIP_AUDIT_LOG_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
  }

  private async preflight(
    url: string,
    method: string,
    resource: string,
    requestBody: Record<string, unknown> | undefined,
    entityId: string | undefined,
    updateFieldNames: string[] | null,
  ) {
    const previousValues =
      updateFieldNames && entityId
        ? await fetchCurrentValues(resource, entityId, updateFieldNames)
        : null;

    const memberIds = new Set<string>();
    if (requestBody) {
      for (const field of Object.keys(MEMBER_REF_FIELDS)) {
        const newVal = requestBody[field];
        if (typeof newVal === 'string' && newVal) memberIds.add(newVal);
        const prevVal = previousValues?.[field];
        if (typeof prevVal === 'string' && prevVal) memberIds.add(prevVal);
      }
    }
    const memberNames = await resolveMemberNames([...memberIds]);

    const relationMappingResult = await buildRelationMappingChanges(
      url,
      method,
      requestBody,
      entityId,
    );

    return { previousValues, memberNames, relationMappingResult };
  }

  private async persist(
    organizationId: string,
    userId: string,
    memberId: string | undefined,
    method: string,
    path: string,
    resource: string,
    action: string,
    request: AuthenticatedRequest,
    responseBody: unknown,
    changes: ChangesRecord | null,
    commentContext: AuditContextOverride | null,
    descriptionOverride: string | null,
  ): Promise<void> {
    const entityType =
      commentContext?.entityType ?? RESOURCE_TO_ENTITY_TYPE[resource] ?? null;
    const entityId =
      commentContext?.entityId ?? extractEntityId(request, method, responseBody);
    const description =
      commentContext?.description ??
      descriptionOverride ??
      buildDescription(method, action, resource);

    const auditData: Record<string, unknown> = {
      action: description,
      method,
      path,
      resource,
      permission: action,
    };
    if (changes) {
      auditData.changes = changes;
    }

    // Append to the per-organization hash chain under an advisory lock so the
    // prev-hash read + insert are serialised (concurrent writes can't fork the
    // chain). seq/id/timestamp are DB-generated, so we hash after insert and
    // patch rowHash within the same transaction.
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AUDIT_CHAIN_LOCK_NS}, hashtext(${organizationId}))`;

      const prev = await tx.auditLog.findFirst({
        where: { organizationId },
        orderBy: { seq: 'desc' },
        select: { rowHash: true },
      });
      const prevHash = prev?.rowHash ?? null;

      const created = await tx.auditLog.create({
        data: {
          organizationId,
          userId,
          memberId: memberId ?? null,
          entityType,
          entityId,
          description,
          data: auditData as Prisma.InputJsonValue,
          prevHash,
        },
        select: {
          id: true,
          seq: true,
          timestamp: true,
          memberId: true,
          entityType: true,
          entityId: true,
        },
      });

      const rowHash = computeRowHash({
        seq: created.seq,
        id: created.id,
        organizationId,
        userId,
        memberId: created.memberId,
        timestamp: created.timestamp,
        entityType: created.entityType,
        entityId: created.entityId,
        data: auditData,
        prevHash,
      });

      await tx.auditLog.update({ where: { id: created.id }, data: { rowHash } });
    });
  }
}
