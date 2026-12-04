/**
 * Network security scanner.
 *
 * Checks:
 *   - net_sg_open_admin_ports      No SG rule 0.0.0.0/0 on admin ports
 *   - net_public_ips_tagged        Reserved public IPs attached to tagged hosts
 *   - net_default_sg_restrictive   Default SG is not permissive
 *   - net_db_no_public_ingress     No public inbound to managed DB servers
 *   - net_vpc_isolation            Production instances in non-default private network
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { SCALEWAY_ZONES_BY_REGION } from '@matproof/integration-platform';
import { fail, pass, type ScanContext } from '../common';

// -----------------------------------------------------------------------------
// Scaleway types
// -----------------------------------------------------------------------------

interface SecurityGroupRule {
  id: string;
  protocol: 'TCP' | 'UDP' | 'ICMP' | 'ANY';
  direction: 'inbound' | 'outbound';
  action: 'accept' | 'drop';
  ip_range: string;
  dest_port_from?: number | null;
  dest_port_to?: number | null;
  position?: number;
  editable?: boolean;
}

interface SecurityGroup {
  id: string;
  name: string;
  description?: string;
  project: string;
  organization?: string;
  zone?: string;
  organization_default?: boolean;
  project_default?: boolean;
  stateful?: boolean;
  inbound_default_policy?: 'accept' | 'drop';
  outbound_default_policy?: 'accept' | 'drop';
  tags?: string[];
  servers?: Array<{ id: string; name: string }>;
}

interface IpAddress {
  id: string;
  address: string;
  reverse?: string | null;
  project: string;
  zone?: string;
  type?: 'routed_ipv4' | 'routed_ipv6' | 'nat';
  server?: { id: string; name?: string } | null;
  tags?: string[];
}

interface InstanceServer {
  id: string;
  name: string;
  project: string;
  zone?: string;
  tags?: string[];
  state?: string;
  private_nics?: Array<{ id: string; private_network_id: string }>;
}

interface PrivateNetwork {
  id: string;
  name: string;
  project_id: string;
  region: string;
  tags?: string[];
}

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const ADMIN_PORTS = [22, 3389, 3306, 5432, 6379, 27017, 9200, 5984, 9300, 11211];
const BASTION_TAGS = ['bastion', 'edge', 'jumphost'];
const PROD_TAGS = ['env:prod', 'prod', 'production', 'tier:critical'];

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

const hasAnyTag = (tags: string[] | undefined, needles: string[]): boolean =>
  (tags ?? []).some((t) => needles.includes(t.toLowerCase()));

const portRangeHits = (rule: SecurityGroupRule, ports: number[]): boolean => {
  if (rule.dest_port_from == null && rule.dest_port_to == null) return true; // all ports
  const from = rule.dest_port_from ?? 0;
  const to = rule.dest_port_to ?? from;
  return ports.some((p) => p >= from && p <= to);
};

const isPublicRange = (cidr: string): boolean =>
  cidr === '0.0.0.0/0' || cidr === '::/0';

// -----------------------------------------------------------------------------
// Checks
// -----------------------------------------------------------------------------

function checkOpenAdminPorts(
  sg: SecurityGroup,
  rules: SecurityGroupRule[],
): SecurityFinding[] {
  const offending = rules.filter(
    (r) =>
      r.direction === 'inbound' &&
      r.action === 'accept' &&
      isPublicRange(r.ip_range) &&
      (r.protocol === 'TCP' || r.protocol === 'ANY') &&
      portRangeHits(r, ADMIN_PORTS),
  );

  if (offending.length > 0) {
    return [
      fail({
        checkId: 'net_sg_open_admin_ports',
        title: `Security group "${sg.name}" exposes admin ports to the internet`,
        description: `${offending.length} rule(s) allow 0.0.0.0/0 access to common admin ports (${ADMIN_PORTS.join(', ')}).`,
        severity: 'critical',
        resourceType: 'security_group',
        resourceId: sg.id,
        remediation:
          'Restrict the source CIDR to a known bastion/VPN range. Prefer access via a Private Network + bastion host.',
        evidence: {
          sgName: sg.name,
          zone: sg.zone,
          offendingRules: offending.map((r) => ({
            id: r.id,
            protocol: r.protocol,
            port_from: r.dest_port_from,
            port_to: r.dest_port_to,
            ip_range: r.ip_range,
          })),
        },
      }),
    ];
  }
  return [
    pass({
      checkId: 'net_sg_open_admin_ports',
      title: `Security group "${sg.name}" has no open admin ports`,
      description: 'No inbound rule from 0.0.0.0/0 reaches a sensitive admin port.',
      resourceType: 'security_group',
      resourceId: sg.id,
      evidence: { sgName: sg.name, zone: sg.zone, ruleCount: rules.length },
    }),
  ];
}

function checkDefaultSgRestrictive(sg: SecurityGroup): SecurityFinding[] {
  if (!sg.organization_default && !sg.project_default) return [];
  const permissive =
    sg.inbound_default_policy === 'accept' || sg.outbound_default_policy === 'accept';
  if (permissive) {
    return [
      fail({
        checkId: 'net_default_sg_restrictive',
        title: `Default security group "${sg.name}" is permissive`,
        description: `Default policy — inbound: ${sg.inbound_default_policy}, outbound: ${sg.outbound_default_policy}.`,
        severity: 'high',
        resourceType: 'security_group',
        resourceId: sg.id,
        remediation:
          'Set inbound_default_policy to "drop" on default security groups. Explicit allow rules should be the only way in.',
        evidence: {
          inbound: sg.inbound_default_policy,
          outbound: sg.outbound_default_policy,
        },
      }),
    ];
  }
  return [
    pass({
      checkId: 'net_default_sg_restrictive',
      title: `Default security group "${sg.name}" is restrictive`,
      description: 'Inbound policy is drop-by-default.',
      resourceType: 'security_group',
      resourceId: sg.id,
    }),
  ];
}

function checkPublicIps(ips: IpAddress[]): SecurityFinding[] {
  return ips.map((ip) => {
    const attachedServerTags = (ip.tags ?? []).map((t) => t.toLowerCase());
    const isBastion = hasAnyTag(attachedServerTags, BASTION_TAGS);
    if (!ip.server) {
      return fail({
        checkId: 'net_public_ips_tagged',
        title: `Public IP ${ip.address} is unattached`,
        description:
          'Reserved public IP with no server attached. Either attach intentionally or release it.',
        severity: 'low',
        resourceType: 'public_ip',
        resourceId: ip.id,
        remediation:
          'Release the IP (Console → Instances → IPs → Delete) unless you are holding it for a known purpose.',
      });
    }
    if (!isBastion) {
      return fail({
        checkId: 'net_public_ips_tagged',
        title: `Public IP on server without bastion/edge tag`,
        description: `IP ${ip.address} attached to server ${ip.server.id} which is not tagged as bastion/edge.`,
        severity: 'medium',
        resourceType: 'public_ip',
        resourceId: ip.id,
        remediation:
          'Tag the server as `bastion` or `edge` if public exposure is intentional, or move it behind a load balancer.',
        evidence: { server: ip.server.id, tags: ip.tags ?? [] },
      });
    }
    return pass({
      checkId: 'net_public_ips_tagged',
      title: `Public IP attached to tagged bastion/edge host`,
      description: `IP ${ip.address} on server ${ip.server.id} is tagged appropriately.`,
      resourceType: 'public_ip',
      resourceId: ip.id,
      evidence: { server: ip.server.id, tags: ip.tags ?? [] },
    });
  });
}

function checkDbNoPublicIngress(
  sg: SecurityGroup,
  rules: SecurityGroupRule[],
): SecurityFinding[] {
  // Heuristic: SG tagged 'database', 'rdb', or 'db' should never have public inbound
  const dbTags = ['database', 'rdb', 'db', 'postgres', 'mysql'];
  if (!hasAnyTag(sg.tags, dbTags)) return [];

  const publicInbound = rules.filter(
    (r) =>
      r.direction === 'inbound' && r.action === 'accept' && isPublicRange(r.ip_range),
  );
  if (publicInbound.length > 0) {
    return [
      fail({
        checkId: 'net_db_no_public_ingress',
        title: `Database SG "${sg.name}" allows public inbound`,
        description: `${publicInbound.length} rule(s) allow 0.0.0.0/0 into a security group tagged as database.`,
        severity: 'critical',
        resourceType: 'security_group',
        resourceId: sg.id,
        remediation:
          'Database SGs should only accept inbound from application SGs or private networks, never from the public internet.',
        evidence: { sgName: sg.name, offendingRules: publicInbound.length },
      }),
    ];
  }
  return [
    pass({
      checkId: 'net_db_no_public_ingress',
      title: `Database SG "${sg.name}" rejects public inbound`,
      description: 'No rule allows inbound traffic from 0.0.0.0/0.',
      resourceType: 'security_group',
      resourceId: sg.id,
    }),
  ];
}

function checkVpcIsolation(
  server: InstanceServer,
  privateNetworks: PrivateNetwork[],
): SecurityFinding[] {
  const isProd = hasAnyTag(server.tags, PROD_TAGS);
  if (!isProd) return [];

  const nics = server.private_nics ?? [];
  const defaultNetworkIds = privateNetworks
    .filter((n) => (n.tags ?? []).includes('default'))
    .map((n) => n.id);
  const attachedToCustomPN = nics.some((n) => !defaultNetworkIds.includes(n.private_network_id));

  if (nics.length === 0) {
    return [
      fail({
        checkId: 'net_vpc_isolation',
        title: `Production server "${server.name}" has no Private Network attachment`,
        description:
          'Production-tagged server is not connected to any Private Network — relies on public-facing IP only.',
        severity: 'high',
        resourceType: 'instance_server',
        resourceId: server.id,
        remediation:
          'Attach the server to a Private Network (Console → Instances → Server → Private Networks).',
      }),
    ];
  }
  if (!attachedToCustomPN) {
    return [
      fail({
        checkId: 'net_vpc_isolation',
        title: `Production server "${server.name}" only uses default Private Network`,
        description:
          'Production workload should run in a dedicated, non-default Private Network for tenant isolation.',
        severity: 'medium',
        resourceType: 'instance_server',
        resourceId: server.id,
        remediation:
          'Create a Private Network for the production environment and attach the server to it.',
      }),
    ];
  }
  return [
    pass({
      checkId: 'net_vpc_isolation',
      title: `Production server "${server.name}" is in a dedicated Private Network`,
      description: 'Server attached to at least one non-default Private Network.',
      resourceType: 'instance_server',
      resourceId: server.id,
    }),
  ];
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------

export async function scanNetwork(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  // Private networks are regional
  const privateNetworks: PrivateNetwork[] = [];
  for (const region of ctx.regions) {
    const pns = await ctx.client.listAll<PrivateNetwork>(
      `/vpc/v2/regions/${region}/private-networks`,
      { organization_id: ctx.organizationId },
      'private_networks',
    );
    privateNetworks.push(...pns);
  }

  // Security groups, IPs, servers are zonal
  for (const region of ctx.regions) {
    const zones = SCALEWAY_ZONES_BY_REGION[region];
    for (const zone of zones) {
      let sgs: SecurityGroup[] = [];
      try {
        sgs = await ctx.client.listAll<SecurityGroup>(
          `/instance/v1/zones/${zone}/security_groups`,
          { organization: ctx.organizationId },
          'security_groups',
        );
      } catch (err) {
        ctx.logger.warn(
          `Failed to list security groups in ${zone}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      for (const sg of sgs) {
        let rules: SecurityGroupRule[] = [];
        try {
          rules = await ctx.client.listAll<SecurityGroupRule>(
            `/instance/v1/zones/${zone}/security_groups/${sg.id}/rules`,
            {},
            'rules',
          );
        } catch (err) {
          ctx.logger.warn(
            `Failed to list rules for SG ${sg.id}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
        findings.push(...checkOpenAdminPorts(sg, rules));
        findings.push(...checkDefaultSgRestrictive(sg));
        findings.push(...checkDbNoPublicIngress(sg, rules));
      }

      let ips: IpAddress[] = [];
      try {
        ips = await ctx.client.listAll<IpAddress>(
          `/instance/v1/zones/${zone}/ips`,
          { organization: ctx.organizationId },
          'ips',
        );
      } catch (err) {
        ctx.logger.warn(
          `Failed to list IPs in ${zone}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      findings.push(...checkPublicIps(ips));

      let servers: InstanceServer[] = [];
      try {
        servers = await ctx.client.listAll<InstanceServer>(
          `/instance/v1/zones/${zone}/servers`,
          { organization: ctx.organizationId },
          'servers',
        );
      } catch (err) {
        ctx.logger.warn(
          `Failed to list servers in ${zone}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      for (const server of servers) {
        findings.push(...checkVpcIsolation(server, privateNetworks));
      }
    }
  }

  return findings;
}
