/**
 * Shared connector-sync execution.
 *
 * Used by BOTH the hourly scheduled task and the "sync now" API action. They
 * must run identical code: if a manual sync behaved differently from the
 * unattended one, the technical file's provenance would depend on which button
 * someone pressed.
 */

import { db, AnnexIvStatus } from '@matproof/db';
import { HuggingFaceConnector } from './connectors/huggingface.connector';
import { MlflowConnector } from './connectors/mlflow.connector';
import { GithubConnector } from './connectors/github.connector';
import type { ConnectorResult } from './connectors/types';
import { markVerified, type SectionFreshnessMap } from './freshness';
import { ANNEX_IV_SECTIONS, type AnnexIvSectionKey } from './version-sealer';
import { decryptConnectorCredential } from './connector-credentials';
import { assessModification } from '../ai-systems/substantial-modification';

export function addHours(from: Date, hours: number): Date {
  return new Date(from.getTime() + hours * 60 * 60 * 1000);
}

type ConfigWithSystem = Awaited<
  ReturnType<typeof db.annexIvConnectorConfig.findMany>
>[number] & {
  aiSystem: { id: string; name: string; organizationId: string } | null;
};

export async function runConnectorForConfig(config: ConfigWithSystem): Promise<ConnectorResult> {
  const credential = await decryptConnectorCredential(config.encryptedCredential);
  const settings = (config.settings ?? {}) as Record<string, unknown>;

  switch (config.source) {
    case 'huggingface':
      return new HuggingFaceConnector().fetchModelMetadata(config.entityId);
    case 'mlflow':
      return new MlflowConnector().fetchModelMetadata(config.entityId, {
        serverUrl: String(settings.serverUrl ?? ''),
        bearerToken: credential ?? undefined,
      });
    case 'github':
      return new GithubConnector().fetchModelMetadata(config.entityId, {
        token: credential ?? undefined,
      });
    default:
      // sagemaker / vertex_ai are wired through the enum but not implemented.
      // Gated on a customer ask rather than built speculatively (PR #172).
      throw new Error(`Connector "${config.source}" is not implemented.`);
  }
}

/**
 * Merge a connector result into the document, non-destructively, and record any
 * drift on the change ledger.
 *
 * Deliberately non-destructive even though this runs unattended: an automated
 * job must never silently overwrite what a human wrote into the technical file.
 * Drift is reported, not applied over the top of an author's words.
 */
export async function applyResult(
  config: ConfigWithSystem,
  result: ConnectorResult,
  now: Date,
): Promise<boolean> {
  const doc = await db.annexIvDocument.findUnique({
    where: { aiSystemId: config.aiSystemId },
  });
  if (!doc) return false;
  if (doc.status === AnnexIvStatus.archived) return false;

  const data: Record<string, unknown> = {};
  let changed = false;

  for (const field of ANNEX_IV_SECTIONS) {
    const incoming = (result.patch as Record<string, unknown>)[field] as
      | Record<string, unknown>
      | undefined;
    if (!incoming) continue;

    const existing = (doc as unknown as Record<string, unknown>)[field] as
      | Record<string, unknown>
      | null;

    const merged: Record<string, unknown> = { ...(existing ?? {}) };
    let sectionChanged = false;
    for (const [key, value] of Object.entries(incoming)) {
      if (merged[key] === undefined || merged[key] === null) {
        merged[key] = value;
        sectionChanged = true;
      }
    }
    if (sectionChanged) {
      data[field] = merged;
      changed = true;
    }
  }

  // Root fields carry the strongest drift signal (a moved commit SHA), so they
  // are compared even when no section changed.
  const beforeSnapshot: Record<string, unknown> = {};
  const afterSnapshot: Record<string, unknown> = {};

  if (result.rootFields) {
    for (const key of ['gitRepoUrl', 'gitCommitSha'] as const) {
      const incoming = result.rootFields[key];
      if (incoming === undefined) continue;
      const existing = (doc as unknown as Record<string, unknown>)[key] as string | null;
      if (existing !== incoming) {
        beforeSnapshot[key] = existing;
        afterSnapshot[key] = incoming;
        data[key] = incoming;
        changed = true;
      }
    }
  }

  const touched = ANNEX_IV_SECTIONS.filter(
    (field) => (result.patch as Record<string, unknown>)[field] !== undefined,
  ) as AnnexIvSectionKey[];

  if (touched.length > 0) {
    data.sectionFreshness = markVerified(
      doc.sectionFreshness as SectionFreshnessMap | null,
      touched,
      `connector:${config.source}`,
      now,
    );
  }

  if (changed) data.version = { increment: 1 };

  await db.annexIvDocument.update({ where: { id: doc.id }, data });

  // Record drift on the ledger so the substantial-modification engine assesses
  // it. Only the root fields are snapshotted: section merges only ever FILL
  // blanks here, which is not a design change.
  if (Object.keys(afterSnapshot).length > 0) {
    const assessment = assessModification(beforeSnapshot, afterSnapshot, {});

    await db.aiSystemChangeLog.create({
      data: {
        aiSystemId: config.aiSystemId,
        organizationId: config.organizationId,
        changedById: null,
        changeType: 'connector_sync',
        before: beforeSnapshot,
        after: afterSnapshot,
        changedFields: assessment.changedFields,
        verdict: assessment.verdict,
        rationale: `Detected by ${config.source} sync of ${config.entityId}. ${assessment.rationale}`,
        triggeredBy: assessment.triggeredBy,
      },
    });
  }

  return changed;
}
