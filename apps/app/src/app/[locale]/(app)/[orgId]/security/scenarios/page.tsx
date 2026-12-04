import type { Metadata } from 'next';
import { db } from '@db/server';
import { hasModule } from '@matproof/db';
import { requirePentestAccess } from '../lib/require-pentest';
import type { CoverageData, CoverageStatus, CoverageTactic } from './scenario-coverage';
import { ScenariosView } from './scenarios-view';

export default async function ScenariosPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { locale, orgId } = await params;
  await requirePentestAccess(locale, orgId);

  // Platform catalog (organizationId = null) + this org's custom scenarios.
  const scenarios = await db.scenarioTemplate.findMany({
    where: { isActive: true, OR: [{ organizationId: null }, { organizationId: orgId }] },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      threatActor: true,
      objective: true,
      attackTactics: true,
      attackTechniques: true,
      tier: true,
      description: true,
      estDurationMin: true,
    },
  });

  const coverage = await buildCoverage(orgId);

  // Premium add-on gate: the catalog stays visible to pentest orgs (upsell),
  // but Run requires the threat-led-testing entitlement (also fail-closed in
  // the API). Pass through so the catalog renders Run vs an upgrade CTA.
  const entitled = await hasModule(db, orgId, 'threat-led-testing');

  return <ScenariosView scenarios={scenarios} coverage={coverage} entitled={entitled} />;
}

/**
 * Cross-run ATT&CK coverage: every technique this org has exercised across all
 * scenario runs, reduced to its LATEST outcome (DORA Art. 25 evidence). Reads
 * the app-side ScenarioTechniqueResult mirror (no per-run engine calls).
 */
async function buildCoverage(orgId: string): Promise<CoverageData> {
  const totalRuns = await db.securityPenetrationTestRun.count({
    where: { organizationId: orgId, runKind: 'scenario' },
  });

  const rows = await db.scenarioTechniqueResult.findMany({
    where: { testRun: { organizationId: orgId, runKind: 'scenario' } },
    select: {
      tacticId: true,
      techniqueId: true,
      techniqueName: true,
      status: true,
      at: true,
      testRunId: true,
    },
    orderBy: { at: 'asc' },
  });

  // Reduce to latest status per technique + count distinct runs it appeared in.
  const byTechnique = new Map<
    string,
    { tacticId: string; techniqueName: string; latestStatus: CoverageStatus; runIds: Set<string> }
  >();
  for (const r of rows) {
    const prev = byTechnique.get(r.techniqueId);
    if (prev) {
      prev.latestStatus = r.status as CoverageStatus; // rows are asc by `at` → last wins
      prev.techniqueName = r.techniqueName;
      prev.tacticId = r.tacticId;
      prev.runIds.add(r.testRunId);
    } else {
      byTechnique.set(r.techniqueId, {
        tacticId: r.tacticId,
        techniqueName: r.techniqueName,
        latestStatus: r.status as CoverageStatus,
        runIds: new Set([r.testRunId]),
      });
    }
  }

  const byTactic = new Map<string, CoverageTactic>();
  for (const [techniqueId, v] of byTechnique) {
    let tactic = byTactic.get(v.tacticId);
    if (!tactic) {
      tactic = { tacticId: v.tacticId, techniques: [] };
      byTactic.set(v.tacticId, tactic);
    }
    tactic.techniques.push({
      tacticId: v.tacticId,
      techniqueId,
      techniqueName: v.techniqueName,
      latestStatus: v.latestStatus,
      runCount: v.runIds.size,
    });
  }

  const tactics = [...byTactic.values()]
    .map((t) => ({
      ...t,
      techniques: t.techniques.sort((a, b) => a.techniqueId.localeCompare(b.techniqueId)),
    }))
    .sort((a, b) => a.tacticId.localeCompare(b.tacticId));

  return { totalRuns, tactics };
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Scenarios' };
}
