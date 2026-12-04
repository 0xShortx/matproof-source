import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { db } from '@matproof/db';

/**
 * Builds a JSON snapshot of all org data for the GDPR Art. 20 right to data
 * portability. Owner-only — verified by the controller before reaching here.
 *
 * Design notes:
 * - Sync, single-pass. Acceptable because Matproof tenants are small.
 *   If/when a tenant crosses ~50MB we should switch to a Trigger.dev job
 *   that builds a ZIP, uploads to S3, and emails the customer a 7-day URL.
 * - File contents (attachments) are NOT inlined — we include the S3 keys
 *   and signed-URL placeholders so the customer can fetch them separately.
 *   Inlining would explode payload size and double the storage egress cost
 *   for no obvious customer benefit.
 * - Models exported reflect the data most customers expect under "give me
 *   my data": account, users, frameworks, controls, policies, vendors, risks,
 *   findings, tasks, evidence metadata, audit logs.
 * - Models deliberately NOT exported: pricing/Stripe IDs (sensitive, not the
 *   customer's data per se), system-internal counters, AI agent credentials
 *   (would defeat the purpose to surface them in plaintext).
 */
@Injectable()
export class DataExportService {
  async buildOrganizationExport(
    organizationId: string,
    requestingUserId: string,
  ): Promise<Record<string, unknown>> {
    // Re-verify owner here as a belt-and-braces check, even though the
    // controller already checks. Same pattern as eraseOrganizationData.
    const member = await db.member.findFirst({
      where: {
        organizationId,
        userId: requestingUserId,
        role: { contains: 'owner' },
      },
    });
    if (!member) {
      throw new ForbiddenException(
        'Only organization owners can export the full organization data.',
      );
    }

    const organization = await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        logo: true,
        createdAt: true,
        metadata: true,
        plan: true,
        trialEndsAt: true,
        hasAccess: true,
        // billing fields excluded (Stripe customer/sub IDs — not user-supplied data)
      },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const [
      members,
      frameworkInstances,
      policies,
      vendors,
      risks,
      controls,
      tasks,
      findings,
      attachments,
      auditLogs,
      apiKeys,
      comments,
    ] = await Promise.all([
      db.member.findMany({
        where: { organizationId },
        select: {
          id: true,
          role: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, image: true, createdAt: true } },
        },
      }),
      db.frameworkInstance.findMany({ where: { organizationId } }),
      db.policy.findMany({ where: { organizationId } }),
      db.vendor.findMany({ where: { organizationId } }),
      db.risk.findMany({ where: { organizationId } }),
      db.control.findMany({ where: { organizationId } }),
      db.task.findMany({ where: { organizationId } }),
      db.finding.findMany({ where: { organizationId } }),
      db.attachment.findMany({
        where: { organizationId },
        select: {
          id: true,
          name: true,
          url: true,
          type: true,
          entityId: true,
          entityType: true,
          createdAt: true,
          updatedAt: true,
          // The Attachment table stores a signed/public URL rather than an
          // S3 object key directly — we include it so customers can fetch
          // the file out-of-band.
        },
      }),
      db.auditLog.findMany({
        where: { organizationId },
        orderBy: { timestamp: 'desc' },
        // Bounded: this is the GDPR Art.20 portability bundle (single payload,
        // memory-safety). The auditor-facing, integrity-verified trail streams
        // without a cap via GET /v1/audit-trail/export.
        take: 10000,
      }),
      db.apiKey.findMany({
        where: { organizationId },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          createdAt: true,
          lastUsedAt: true,
          expiresAt: true,
          isActive: true,
          scopes: true,
          // raw `key` (full token) and `salt` are deliberately excluded
        },
      }),
      db.comment.findMany({ where: { organizationId } }),
    ]);

    return {
      exportFormat: 'matproof-data-export-v1',
      exportedAt: new Date().toISOString(),
      gdprBasis: 'Art. 20 GDPR — right to data portability',
      requestedBy: {
        userId: requestingUserId,
        memberId: member.id,
      },
      organization,
      members,
      frameworkInstances,
      policies,
      vendors,
      risks,
      controls,
      tasks,
      findings,
      attachments,
      auditLogs,
      apiKeys,
      comments,
      counts: {
        members: members.length,
        frameworkInstances: frameworkInstances.length,
        policies: policies.length,
        vendors: vendors.length,
        risks: risks.length,
        controls: controls.length,
        tasks: tasks.length,
        findings: findings.length,
        attachments: attachments.length,
        auditLogs: auditLogs.length,
      },
      notes: [
        'File contents (attachments) are not inlined here — only metadata + S3 keys. Request signed download URLs separately via /v1/attachments/:id/url.',
        'Sensitive fields (API key hashes, Stripe customer IDs, AI agent credentials) are intentionally excluded.',
        'For questions or to request a more comprehensive export, email privacy@matproof.com.',
      ],
    };
  }

  /**
   * User-scoped export (Art. 15 right of access). Returns only the requesting
   * user's profile + their member entries across the orgs they belong to.
   * Available to every authenticated user without owner role.
   */
  async buildUserExport(userId: string): Promise<Record<string, unknown>> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        createdAt: true,
        updatedAt: true,
        signupSource: true,
        members: {
          select: {
            id: true,
            organizationId: true,
            role: true,
            createdAt: true,
            organization: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      exportFormat: 'matproof-user-export-v1',
      exportedAt: new Date().toISOString(),
      gdprBasis: 'Art. 15 GDPR — right of access',
      user,
      notes: [
        'For your full organization data, ask an organization owner to use the organization-level export, or contact privacy@matproof.com.',
      ],
    };
  }
}
