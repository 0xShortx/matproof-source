/**
 * Weights & Biases integration handler.
 *
 * Pulls projects + runs from a W&B entity (team or user). Estimates
 * training compute (FLOPs) from runtime + GPU type to support EU AI
 * Act Article 51(1) systemic-risk threshold detection (10^25 FLOPs).
 */

export interface WandbCredentials {
  api_key: string;
  /** W&B entity (team or user) to scope discovery to */
  entity: string;
}

export interface WandbFinding {
  title: string;
  description: string;
  remediation: string;
  status: string;
  severity: string;
  resultDetails: any;
}

const WANDB_BASE = 'https://api.wandb.ai';

// Alias the global fetch to avoid shadowing by our exported `fetch` name.
const httpFetch = globalThis.fetch.bind(globalThis);

function authHeaders(credentials: WandbCredentials): Record<string, string> {
  // W&B uses HTTP basic auth: empty username + api_key as password
  const token = Buffer.from(`api:${credentials.api_key}`).toString('base64');
  return {
    Authorization: `Basic ${token}`,
    'Content-Type': 'application/json',
  };
}

interface WandbProject {
  name: string;
  entityName: string;
  createdAt: string;
}

interface WandbRun {
  id: string;
  displayName: string;
  state: string;
  runtime: number; // seconds
  createdAt: string;
  config: any;     // arbitrary user-set training config (JSON-encoded)
  summary: any;    // arbitrary training summary (JSON-encoded)
  systemMetrics: any; // GPU info etc. (JSON-encoded string)
}

export async function listProjects(
  credentials: WandbCredentials,
): Promise<WandbProject[]> {
  // GraphQL query for projects under entity
  const query = `query Entity($entity: String!) {
    entity(name: $entity) {
      projects {
        edges { node { name entityName createdAt } }
      }
    }
  }`;
  const res = await httpFetch(`${WANDB_BASE}/graphql`, {
    method: 'POST',
    headers: authHeaders(credentials),
    body: JSON.stringify({ query, variables: { entity: credentials.entity } }),
  });
  if (!res.ok) {
    throw new Error(`W&B GraphQL returned ${res.status}: ${await res.text()}`);
  }
  const body = (await res.json()) as {
    data?: { entity?: { projects?: { edges: Array<{ node: WandbProject }> } } };
  };
  return body.data?.entity?.projects?.edges.map((e) => e.node) ?? [];
}

/**
 * List finished/crashed/running training runs in a single project.
 * Pulls runtime + config + systemMetrics needed for FLOP estimation.
 */
export async function listRuns(
  credentials: WandbCredentials,
  projectName: string,
): Promise<WandbRun[]> {
  // W&B GraphQL: project(entityName, name).runs[edges/node]
  const query = `query Runs($entity: String!, $project: String!) {
    project(entityName: $entity, name: $project) {
      runs {
        edges {
          node {
            id
            displayName
            state
            runtime
            createdAt
            config
            summaryMetrics
            systemMetrics
          }
        }
      }
    }
  }`;
  const res = await httpFetch(`${WANDB_BASE}/graphql`, {
    method: 'POST',
    headers: authHeaders(credentials),
    body: JSON.stringify({
      query,
      variables: { entity: credentials.entity, project: projectName },
    }),
  });
  if (!res.ok) {
    throw new Error(`W&B GraphQL runs returned ${res.status}: ${await res.text()}`);
  }
  const body = (await res.json()) as {
    data?: {
      project?: {
        runs?: {
          edges: Array<{
            node: {
              id: string;
              displayName: string;
              state: string;
              runtime: number;
              createdAt: string;
              config: string | null;
              summaryMetrics: string | null;
              systemMetrics: string | null;
            };
          }>;
        };
      };
    };
  };
  const edges = body.data?.project?.runs?.edges ?? [];
  return edges.map((e) => ({
    id: e.node.id,
    displayName: e.node.displayName,
    state: e.node.state,
    runtime: e.node.runtime ?? 0,
    createdAt: e.node.createdAt,
    config: parseJson(e.node.config),
    summary: parseJson(e.node.summaryMetrics),
    systemMetrics: parseJson(e.node.systemMetrics),
  }));
}

function parseJson(s: string | null): any {
  if (!s) return {};
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

/**
 * Best-effort GPU type extraction from a run's systemMetrics or config.
 * W&B logs CUDA device info under various keys depending on the framework
 * (PyTorch Lightning, HuggingFace Trainer, raw PyTorch, etc.).
 */
function inferGpuType(run: WandbRun): { gpuType: string | null; gpuCount: number } {
  const sys = run.systemMetrics ?? {};
  // Common locations for GPU info in W&B systemMetrics:
  //   sys.gpu                  -> "NVIDIA A100-SXM4-80GB"
  //   sys.gpu_type             -> "A100"
  //   sys.gpu_devices          -> [{ name: "NVIDIA H100" }, ...]
  const candidates: string[] = [];
  if (typeof sys.gpu === 'string') candidates.push(sys.gpu);
  if (typeof sys.gpu_type === 'string') candidates.push(sys.gpu_type);
  if (Array.isArray(sys.gpu_devices)) {
    for (const d of sys.gpu_devices) {
      if (d && typeof d.name === 'string') candidates.push(d.name);
    }
  }
  // Also check config (HuggingFace Trainer puts this in args sometimes)
  const cfg = run.config ?? {};
  if (typeof cfg.gpu_type === 'string') candidates.push(cfg.gpu_type);

  const gpuCount =
    (typeof sys.gpu_count === 'number' ? sys.gpu_count : null) ??
    (Array.isArray(sys.gpu_devices) ? sys.gpu_devices.length : null) ??
    (typeof cfg.world_size === 'number' ? cfg.world_size : null) ??
    1;

  // Match a known GPU model in any candidate string.
  const known = Object.keys(GPU_PEAK_FLOPS_PER_SECOND);
  for (const c of candidates) {
    const cLower = c.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const k of known) {
      if (cLower.includes(k)) return { gpuType: k, gpuCount };
    }
  }
  return { gpuType: null, gpuCount };
}

export type WandbModelGroup = {
  /** Stable composite ID across discovery runs */
  externalId: string;
  /** displayName used as the model name */
  name: string;
  entity: string;
  project: string;
  runCount: number;
  cumulativeFlops: number;
  hasSystemicRisk: boolean; // cumulativeFlops > 10^25
  latestRunAt: string;
};

const SYSTEMIC_RISK_THRESHOLD = 1e25;

/**
 * Discover all "model groups" across an entity's projects. A group is
 * defined as runs sharing a `displayName` within a single project — this
 * matches the typical training pattern (multiple resumed/finetuning runs
 * tagged with the same human name). Cumulative FLOPs aggregate across the
 * group; if the total crosses 10^25 the model is flagged systemic-risk
 * per Article 51(1).
 *
 * Note: GPU/runtime data depends on the user logging it via wandb. Runs
 * with no detectable GPU contribute 0 FLOPs to the estimate. UI should
 * surface that ambiguity instead of pretending zero = "not systemic".
 */
export async function discoverModels(
  credentials: WandbCredentials,
): Promise<WandbModelGroup[]> {
  const projects = await listProjects(credentials);
  const groups = new Map<string, WandbModelGroup>();

  for (const project of projects) {
    let runs: WandbRun[];
    try {
      runs = await listRuns(credentials, project.name);
    } catch {
      // Skip projects we can't read (permissions etc.) — don't fail the whole sync.
      continue;
    }
    for (const run of runs) {
      // Skip crashed/aborted with zero runtime (probably never started training)
      if (!run.runtime || run.runtime <= 0) continue;

      const displayName = run.displayName || run.id;
      const key = `${credentials.entity}/${project.name}/${displayName}`;
      const { gpuType, gpuCount } = inferGpuType(run);
      const flops = estimateFlops(run.runtime, gpuType, gpuCount);

      const existing = groups.get(key);
      if (existing) {
        existing.runCount += 1;
        existing.cumulativeFlops += flops;
        existing.hasSystemicRisk =
          existing.cumulativeFlops > SYSTEMIC_RISK_THRESHOLD;
        if (run.createdAt > existing.latestRunAt) existing.latestRunAt = run.createdAt;
      } else {
        groups.set(key, {
          externalId: key,
          name: displayName,
          entity: credentials.entity,
          project: project.name,
          runCount: 1,
          cumulativeFlops: flops,
          hasSystemicRisk: flops > SYSTEMIC_RISK_THRESHOLD,
          latestRunAt: run.createdAt,
        });
      }
    }
  }

  return [...groups.values()];
}

/**
 * Estimate FLOPs from runtime + GPU model + GPU count.
 *
 * Reference (peak FP16/BF16 throughput per GPU):
 *  - A100 (80GB):  312 TFLOPs (BF16)
 *  - H100:         989 TFLOPs (FP16 with sparsity ~ 1979)
 *  - V100:         125 TFLOPs (FP16)
 *  - T4:            65 TFLOPs (FP16)
 *
 * Real utilization is typically 30-50% of peak; we use a 0.4 utilization
 * factor as a conservative estimate (matches the Epoch AI methodology).
 */
const GPU_PEAK_FLOPS_PER_SECOND: Record<string, number> = {
  a100: 312e12,
  h100: 989e12,
  v100: 125e12,
  t4: 65e12,
  l4: 121e12,
  rtx4090: 165e12,
};

const UTILIZATION = 0.4;

export function estimateFlops(
  runtimeSeconds: number,
  gpuType: string | null,
  gpuCount: number,
): number {
  if (!gpuType || !runtimeSeconds || !gpuCount) return 0;
  const key = gpuType.toLowerCase().replace(/[^a-z0-9]/g, '');
  const peak = GPU_PEAK_FLOPS_PER_SECOND[key] ?? 0;
  return peak * UTILIZATION * runtimeSeconds * gpuCount;
}

export async function fetch(credentials: WandbCredentials): Promise<WandbFinding[]> {
  const findings: WandbFinding[] = [];

  try {
    const projects = await listProjects(credentials);
    findings.push({
      title: 'W&B API availability',
      description: `Authenticated to W&B and listed ${projects.length} project(s) under entity "${credentials.entity}".`,
      remediation: '',
      status: 'PASSED',
      severity: 'INFO',
      resultDetails: { projectCount: projects.length },
    });

    findings.push({
      title: 'W&B training compute inventory',
      description:
        `${projects.length} project(s) will be scanned for training runs. Per-run FLOP estimates feed EU AI Act Art. 51(1) systemic-risk classification (threshold: 10^25 FLOPs cumulative).`,
      remediation:
        'Models exceeding 10^25 FLOPs in cumulative training compute must be classified as systemic-risk GPAI per Annex XIII.',
      status: 'INFO',
      severity: 'MEDIUM',
      resultDetails: {
        projects: projects.slice(0, 50).map((p) => p.name),
      },
    });
  } catch (err) {
    findings.push({
      title: 'W&B API availability',
      description: `Failed to authenticate to W&B: ${(err as Error).message}`,
      remediation: 'Verify the API key and entity name (team or user).',
      status: 'FAILED',
      severity: 'HIGH',
      resultDetails: { error: (err as Error).message },
    });
  }

  return findings;
}
