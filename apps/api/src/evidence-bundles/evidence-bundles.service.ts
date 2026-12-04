import { db } from '@matproof/db';
import { Injectable, Logger } from '@nestjs/common';
import type { BundleManifest, BundleSignature } from './bundle-manifest.types';

export interface BundleVerificationResult {
  /** True when Matproof issued a bundle with this digest. */
  issued: boolean;
  issuedAt?: string;
  formatVersion?: number;
  scopeKind?: string;
  fileCount?: number;
  revoked?: boolean;
  revokedAt?: string;
  revokedReason?: string;
  keyId?: string;
  /** Only present when the organisation already publishes a trust portal. */
  organizationName?: string;
}

@Injectable()
export class EvidenceBundlesService {
  private readonly logger = new Logger(EvidenceBundlesService.name);

  /**
   * Records a bundle we handed out, so it can be verified and, if necessary,
   * revoked later.
   *
   * Recording must never break the download. If the row cannot be written the
   * customer still gets a bundle that verifies offline against SHA256SUMS and
   * its signature; only the online lookup at /verify is unavailable for it.
   */
  async record(params: {
    manifest: BundleManifest;
    signature: BundleSignature | null;
    createdById?: string | null;
  }): Promise<void> {
    const { manifest, signature } = params;

    try {
      await db.evidenceBundle.create({
        data: {
          bundleDigest: manifest.bundleDigest,
          formatVersion: manifest.formatVersion,
          scopeKind: manifest.scope.kind,
          taskId: manifest.scope.taskId ?? null,
          fileCount: manifest.scope.fileCount,
          totalBytes: BigInt(manifest.scope.totalBytes),
          heldRuns: manifest.scope.heldRuns,
          signature: signature?.signature ?? null,
          keyId: signature?.keyId ?? null,
          organizationId: manifest.organization.id,
          createdById: params.createdById ?? null,
        },
      });
    } catch (error) {
      this.logger.error(
        `Could not record evidence bundle ${manifest.bundleDigest}: ${error}`,
      );
    }
  }

  /**
   * Confirms that we issued a bundle, given only its digest.
   *
   * The caller sends a hash, never the evidence, so verification leaks nothing
   * about the customer's files. The organisation name is withheld unless that
   * organisation already runs a published trust portal, otherwise this endpoint
   * would turn into an oracle for our customer list.
   */
  async verifyByDigest(bundleDigest: string): Promise<BundleVerificationResult> {
    const bundle = await db.evidenceBundle.findUnique({
      where: { bundleDigest },
      select: {
        createdAt: true,
        formatVersion: true,
        scopeKind: true,
        fileCount: true,
        revokedAt: true,
        revokedReason: true,
        keyId: true,
        organization: {
          select: { name: true, trust: { select: { status: true } } },
        },
      },
    });

    if (!bundle) {
      return { issued: false };
    }

    const publishesTrustPortal = bundle.organization.trust.some(
      (trust) => trust.status === 'published',
    );

    return {
      issued: true,
      issuedAt: bundle.createdAt.toISOString(),
      formatVersion: bundle.formatVersion,
      scopeKind: bundle.scopeKind,
      fileCount: bundle.fileCount,
      revoked: bundle.revokedAt !== null,
      ...(bundle.revokedAt ? { revokedAt: bundle.revokedAt.toISOString() } : {}),
      ...(bundle.revokedReason
        ? { revokedReason: bundle.revokedReason }
        : {}),
      ...(bundle.keyId ? { keyId: bundle.keyId } : {}),
      ...(publishesTrustPortal
        ? { organizationName: bundle.organization.name }
        : {}),
    };
  }
}
