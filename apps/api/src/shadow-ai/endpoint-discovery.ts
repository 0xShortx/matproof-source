/**
 * Endpoint shadow-AI discovery: classify an org's installed-app inventory
 * (collected by the device agent) against the AI-tools catalog and upsert one
 * ShadowAiSignal(source=device) per detected tool. Pure function over the db
 * client so both the scheduled Trigger task and the on-demand API endpoint can
 * call it. No device-agent change — it reads the rows already collected.
 */
import type { db as Db } from '@matproof/db';
import { matchBrowserExtension, matchEndpointApp } from './ai-tools-catalog';

export interface EndpointDiscoveryResult {
  appsClassified: number;
  toolsFound: number;
}

export async function runEndpointDiscoveryForOrg(
  db: typeof Db,
  organizationId: string,
): Promise<EndpointDiscoveryResult> {
  // All installed apps + browser extensions across the org's devices.
  const apps = await db.deviceInstalledApp.findMany({
    where: { device: { organizationId } },
    select: {
      id: true,
      name: true,
      version: true,
      bundleId: true,
      deviceId: true,
      kind: true,
      extensionId: true,
      browser: true,
      isAiTool: true,
      aiToolKey: true,
    },
  });

  // Classify + collect per-tool aggregates (distinct devices + a small
  // evidence sample). Also reconcile the isAiTool/aiToolKey flags on rows.
  const perTool = new Map<
    string,
    { label: string; deviceIds: Set<string>; samples: string[] }
  >();
  const flagUpdates: Array<{ id: string; isAiTool: boolean; aiToolKey: string | null }> = [];
  let appsClassified = 0;

  for (const app of apps) {
    // Browser extensions match by store id / name; native apps by name / bundle id.
    const tool =
      app.kind === 'browser_extension'
        ? matchBrowserExtension({ extensionId: app.extensionId, name: app.name })
        : matchEndpointApp(app.name, app.bundleId);
    const matchedKey = tool?.key ?? null;
    const isAiTool = Boolean(tool);

    // Only write a flag update when it actually changes (avoid churn).
    if (app.isAiTool !== isAiTool || app.aiToolKey !== matchedKey) {
      flagUpdates.push({ id: app.id, isAiTool, aiToolKey: matchedKey });
    }

    if (!tool) continue;
    appsClassified++;
    const agg =
      perTool.get(tool.key) ??
      { label: tool.label, deviceIds: new Set<string>(), samples: [] };
    agg.deviceIds.add(app.deviceId);
    if (agg.samples.length < 5) {
      const label =
        app.kind === 'browser_extension'
          ? `${app.name} (${app.browser ?? 'browser'} ext)`
          : `${app.name} ${app.version}`.trim();
      agg.samples.push(label);
    }
    perTool.set(tool.key, agg);
  }

  // Persist flag reconciliation (small batches; updateMany per state group).
  const toFlag = flagUpdates.filter((u) => u.isAiTool);
  const toUnflag = flagUpdates.filter((u) => !u.isAiTool);
  await Promise.all([
    ...toFlag.map((u) =>
      db.deviceInstalledApp.update({
        where: { id: u.id },
        data: { isAiTool: true, aiToolKey: u.aiToolKey },
      }),
    ),
    toUnflag.length > 0
      ? db.deviceInstalledApp.updateMany({
          where: { id: { in: toUnflag.map((u) => u.id) } },
          data: { isAiTool: false, aiToolKey: null },
        })
      : Promise.resolve(),
  ]);

  // Upsert one signal per detected tool. Re-running refreshes counts +
  // lastSeenAt without disturbing an existing triage status.
  const now = new Date();
  for (const [toolKey, agg] of perTool) {
    await db.shadowAiSignal.upsert({
      where: {
        organizationId_toolKey_source: {
          organizationId,
          toolKey,
          source: 'device',
        },
      },
      create: {
        organizationId,
        toolKey,
        toolLabel: agg.label,
        source: 'device',
        deviceCount: agg.deviceIds.size,
        evidence: { sampleApps: agg.samples },
        firstSeenAt: now,
        lastSeenAt: now,
      },
      update: {
        toolLabel: agg.label,
        deviceCount: agg.deviceIds.size,
        evidence: { sampleApps: agg.samples },
        lastSeenAt: now,
      },
    });
  }

  return { appsClassified, toolsFound: perTool.size };
}
