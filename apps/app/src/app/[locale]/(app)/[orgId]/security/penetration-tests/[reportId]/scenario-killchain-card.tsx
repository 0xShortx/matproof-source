import { db } from '@db/server';

import { ScenarioKillChain } from './scenario-killchain';

/**
 * Server card for the run page. Renders the live ATT&CK kill-chain ONLY when
 * the run is a scenario (runKind = 'scenario'); returns null for normal
 * pentests and for runs whose ownership row / template can't be resolved.
 * The scenario meta (threat actor, objective, planned tactics/techniques)
 * comes from the catalog template stamped on the run at dispatch.
 */
export async function ScenarioKillChainCard({
  orgId,
  reportId,
}: {
  orgId: string;
  reportId: string;
}) {
  const run = await db.securityPenetrationTestRun.findFirst({
    where: { providerRunId: reportId, organizationId: orgId },
    select: { runKind: true, scenarioTemplateId: true },
  });
  if (!run || run.runKind !== 'scenario' || !run.scenarioTemplateId) return null;

  const template = await db.scenarioTemplate.findUnique({
    where: { id: run.scenarioTemplateId },
    select: {
      name: true,
      threatActor: true,
      objective: true,
      attackTactics: true,
      attackTechniques: true,
    },
  });
  if (!template) return null;

  return (
    <ScenarioKillChain
      orgId={orgId}
      reportId={reportId}
      meta={{
        name: template.name,
        threatActor: template.threatActor,
        objective: template.objective,
        attackTactics: template.attackTactics,
        attackTechniques: template.attackTechniques,
      }}
    />
  );
}
