/**
 * Kubernetes (Kapsule) scanner.
 *
 * Checks:
 *   - k8s_cluster_version_supported   Not EOL (within 2 minor versions of current)
 *   - k8s_private_endpoint            API endpoint is private
 *   - k8s_autoupgrade_enabled         Auto-upgrade configured
 *   - k8s_pool_node_hardening         Node pools use hardened images
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

interface K8sCluster {
  id: string;
  name: string;
  region: string;
  project_id: string;
  status?: string;
  version?: string;
  cni?: string;
  auto_upgrade?: {
    enabled?: boolean;
    maintenance_window?: Record<string, unknown>;
  };
  cluster_url?: string;
  private_network_id?: string | null;
  open_id_connect_config?: Record<string, unknown> | null;
}

interface K8sVersion {
  name: string;
  label?: string;
  available_container_runtimes?: string[];
  available_cnis?: string[];
}

interface K8sPool {
  id: string;
  name: string;
  cluster_id: string;
  node_type?: string;
  autoscaling?: boolean;
  autohealing?: boolean;
  container_runtime?: string;
  upgrade_policy?: Record<string, unknown>;
  tags?: string[];
}

const HARDENED_RUNTIMES = ['containerd'];

export async function scanKapsule(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  for (const region of ctx.regions) {
    let clusters: K8sCluster[] = [];
    try {
      clusters = await ctx.client.listAll<K8sCluster>(
        `/k8s/v1/regions/${region}/clusters`,
        { organization_id: ctx.organizationId },
        'clusters',
      );
    } catch (err) {
      ctx.logger.warn(
        `Failed to list K8s clusters in ${region}: ${err instanceof Error ? err.message : String(err)}`,
      );
      continue;
    }
    if (clusters.length === 0) continue;

    // Supported versions per region
    let versions: K8sVersion[] = [];
    try {
      versions = await ctx.client.listAll<K8sVersion>(
        `/k8s/v1/regions/${region}/versions`,
        {},
        'versions',
      );
    } catch {
      // Non-fatal
    }
    const supportedVersions = new Set(versions.map((v) => v.name));

    for (const cluster of clusters) {
      // Version check
      if (cluster.version && supportedVersions.size > 0 && !supportedVersions.has(cluster.version)) {
        findings.push(
          fail({
            checkId: 'k8s_cluster_version_supported',
            title: `Kapsule cluster "${cluster.name}" runs an unsupported version`,
            description: `Cluster on ${cluster.version}, which is not in Scaleway's current supported list.`,
            severity: 'high',
            resourceType: 'k8s_cluster',
            resourceId: cluster.id,
            remediation:
              'Upgrade the cluster control plane via Console → Kubernetes → Cluster → Upgrade.',
            evidence: { current: cluster.version, supported: [...supportedVersions] },
          }),
        );
      } else if (cluster.version) {
        findings.push(
          pass({
            checkId: 'k8s_cluster_version_supported',
            title: `Kapsule cluster "${cluster.name}" on supported version`,
            description: `Running Kubernetes ${cluster.version}.`,
            resourceType: 'k8s_cluster',
            resourceId: cluster.id,
          }),
        );
      }

      // Private endpoint
      if (!cluster.private_network_id) {
        findings.push(
          fail({
            checkId: 'k8s_private_endpoint',
            title: `Kapsule cluster "${cluster.name}" has a public API endpoint`,
            description: 'API server is reachable from the public internet.',
            severity: 'high',
            resourceType: 'k8s_cluster',
            resourceId: cluster.id,
            remediation:
              'Attach the cluster to a Private Network and restrict kubeconfig access to your VPN/bastion.',
          }),
        );
      } else {
        findings.push(
          pass({
            checkId: 'k8s_private_endpoint',
            title: `Kapsule cluster "${cluster.name}" uses a private API endpoint`,
            description: `Attached to Private Network ${cluster.private_network_id}.`,
            resourceType: 'k8s_cluster',
            resourceId: cluster.id,
          }),
        );
      }

      // Auto-upgrade
      const upgradeEnabled = cluster.auto_upgrade?.enabled === true;
      if (upgradeEnabled) {
        findings.push(
          pass({
            checkId: 'k8s_autoupgrade_enabled',
            title: `Kapsule cluster "${cluster.name}" has auto-upgrade enabled`,
            description: 'Cluster will receive security patches automatically.',
            resourceType: 'k8s_cluster',
            resourceId: cluster.id,
          }),
        );
      } else {
        findings.push(
          fail({
            checkId: 'k8s_autoupgrade_enabled',
            title: `Kapsule cluster "${cluster.name}" has auto-upgrade disabled`,
            description: 'Without auto-upgrade, security patches rely on manual action.',
            severity: 'medium',
            resourceType: 'k8s_cluster',
            resourceId: cluster.id,
            remediation:
              'Enable auto-upgrade with a defined maintenance window (Console → Kubernetes → Cluster → Upgrade).',
          }),
        );
      }

      // Pool hardening
      try {
        const pools = await ctx.client.listAll<K8sPool>(
          `/k8s/v1/regions/${region}/pools`,
          { cluster_id: cluster.id },
          'pools',
        );
        for (const pool of pools) {
          const runtime = pool.container_runtime ?? '';
          if (!HARDENED_RUNTIMES.includes(runtime)) {
            findings.push(
              fail({
                checkId: 'k8s_pool_node_hardening',
                title: `Node pool "${pool.name}" uses non-hardened runtime`,
                description: `Container runtime: ${runtime || 'unknown'}.`,
                severity: 'low',
                resourceType: 'k8s_pool',
                resourceId: pool.id,
                remediation: 'Migrate the pool to a containerd-based runtime.',
              }),
            );
          } else {
            findings.push(
              pass({
                checkId: 'k8s_pool_node_hardening',
                title: `Node pool "${pool.name}" runs ${runtime}`,
                description: 'Hardened container runtime in use.',
                resourceType: 'k8s_pool',
                resourceId: pool.id,
              }),
            );
          }
        }
      } catch (err) {
        ctx.logger.warn(
          `Failed to list pools for ${cluster.id}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }

  return findings;
}
