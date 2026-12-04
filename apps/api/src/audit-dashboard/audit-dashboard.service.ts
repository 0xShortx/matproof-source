import { Injectable, Logger } from '@nestjs/common';
import { db, FindingStatus } from '@matproof/db';

@Injectable()
export class AuditDashboardService {
  private readonly logger = new Logger(AuditDashboardService.name);

  async getOverview(organizationId: string) {
    const [
      findings,
      caps,
      tasks,
      policies,
      risks,
      vendors,
      activePlan,
    ] = await Promise.all([
      db.finding.findMany({
        where: { organizationId },
        select: { id: true, status: true, severity: true, dueDate: true, closedAt: true, createdAt: true },
      }),
      db.correctiveAction.findMany({
        where: { organizationId },
        select: { id: true, status: true, dueDate: true },
      }),
      db.task.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.policy.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.risk.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.vendor.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.auditPlan.findFirst({
        where: { organizationId, status: { notIn: ['completed', 'cancelled'] } },
        select: { id: true, name: true, status: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const now = new Date();

    // Findings stats
    const findingsByStatus: Record<string, number> = {};
    const findingsBySeverity: Record<string, number> = {};
    let findingsOverdue = 0;
    let totalResolutionMs = 0;
    let closedCount = 0;

    for (const f of findings) {
      findingsByStatus[f.status] = (findingsByStatus[f.status] || 0) + 1;
      findingsBySeverity[f.severity] = (findingsBySeverity[f.severity] || 0) + 1;
      if (f.dueDate && f.status !== 'closed' && new Date(f.dueDate) < now) findingsOverdue++;
      if (f.closedAt) {
        totalResolutionMs += new Date(f.closedAt).getTime() - new Date(f.createdAt).getTime();
        closedCount++;
      }
    }

    // CAPs stats
    const capsByStatus: Record<string, number> = {};
    let capsOverdue = 0;
    for (const c of caps) {
      capsByStatus[c.status] = (capsByStatus[c.status] || 0) + 1;
      if (c.dueDate && !['verified', 'closed'].includes(c.status) && new Date(c.dueDate) < now) {
        capsOverdue++;
      }
    }

    // Tasks stats
    const completedTasks = tasks.filter((t) => t.status === 'done').length;
    const taskCompletionRate = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

    // Policies stats
    const policiesByStatus: Record<string, number> = {};
    for (const p of policies) {
      policiesByStatus[p.status] = (policiesByStatus[p.status] || 0) + 1;
    }

    // Risks stats
    const risksByStatus: Record<string, number> = {};
    for (const r of risks) {
      risksByStatus[r.status] = (risksByStatus[r.status] || 0) + 1;
    }

    return {
      findings: {
        total: findings.length,
        byStatus: findingsByStatus,
        bySeverity: findingsBySeverity,
        overdue: findingsOverdue,
        avgResolutionDays: closedCount > 0
          ? Math.round(totalResolutionMs / closedCount / (1000 * 60 * 60 * 24))
          : null,
      },
      correctiveActions: {
        total: caps.length,
        byStatus: capsByStatus,
        overdue: capsOverdue,
      },
      tasks: {
        total: tasks.length,
        completed: completedTasks,
        completionRate: taskCompletionRate,
      },
      policies: {
        total: policies.length,
        byStatus: policiesByStatus,
      },
      risks: {
        total: risks.length,
        byStatus: risksByStatus,
      },
      vendors: {
        total: vendors.length,
      },
      activePlan,
    };
  }

  async getReadiness(organizationId: string) {
    const [tasks, policies, findings, risks, vendors] = await Promise.all([
      db.task.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.policy.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.finding.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.risk.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
      db.vendor.findMany({
        where: { organizationId },
        select: { id: true, status: true },
      }),
    ]);

    // Evidence: done tasks / total tasks (30%)
    const completedTasks = tasks.filter((t) => t.status === 'done').length;
    const evidenceScore = tasks.length > 0 ? completedTasks / tasks.length : 1;

    // Policies: published / total (20%)
    const publishedPolicies = policies.filter((p) => p.status === 'published').length;
    const policyScore = policies.length > 0 ? publishedPolicies / policies.length : 1;

    // Findings: closed / total (20%) - 0 findings = 100%
    const closedFindings = findings.filter((f) => f.status === 'closed').length;
    const findingScore = findings.length > 0 ? closedFindings / findings.length : 1;

    // Risk Assessment: closed or pending / total (15%)
    const assessedRisks = risks.filter((r) => r.status === 'closed' || r.status === 'pending').length;
    const riskScore = risks.length > 0 ? assessedRisks / risks.length : 1;

    // Vendor Assessment: assessed / total (10%)
    const assessedVendors = vendors.filter((v) => v.status === 'assessed').length;
    const vendorScore = vendors.length > 0 ? assessedVendors / vendors.length : 1;

    // Integration health placeholder (5%)
    const integrationScore = 1; // TODO: calculate from integration checks

    const overallScore = Math.round(
      (evidenceScore * 30 +
        policyScore * 20 +
        findingScore * 20 +
        riskScore * 15 +
        vendorScore * 10 +
        integrationScore * 5),
    );

    // Gap analysis - prioritized list of open items
    const gaps: { area: string; description: string; priority: string }[] = [];

    const openFindings = findings.filter((f) => f.status !== 'closed');
    if (openFindings.length > 0) {
      gaps.push({
        area: 'Findings',
        description: `${openFindings.length} findings remain open`,
        priority: 'high',
      });
    }

    const incompleteTasks = tasks.filter((t) => t.status !== 'done');
    if (incompleteTasks.length > 0) {
      gaps.push({
        area: 'Evidence',
        description: `${incompleteTasks.length} evidence tasks incomplete`,
        priority: 'high',
      });
    }

    const unpublishedPolicies = policies.filter((p) => p.status !== 'published');
    if (unpublishedPolicies.length > 0) {
      gaps.push({
        area: 'Policies',
        description: `${unpublishedPolicies.length} policies not published`,
        priority: 'medium',
      });
    }

    const openRisks = risks.filter((r) => r.status === 'open');
    if (openRisks.length > 0) {
      gaps.push({
        area: 'Risks',
        description: `${openRisks.length} risks not assessed`,
        priority: 'medium',
      });
    }

    return {
      score: overallScore,
      breakdown: {
        evidence: { score: Math.round(evidenceScore * 100), weight: 30 },
        policies: { score: Math.round(policyScore * 100), weight: 20 },
        findings: { score: Math.round(findingScore * 100), weight: 20 },
        risks: { score: Math.round(riskScore * 100), weight: 15 },
        vendors: { score: Math.round(vendorScore * 100), weight: 10 },
        integrations: { score: Math.round(integrationScore * 100), weight: 5 },
      },
      gaps,
    };
  }

  async getReadinessByFramework(
    organizationId: string,
    frameworkInstanceId: string,
  ) {
    // RequirementMaps for this framework, with linked requirement metadata
    // and the evidence-link approval status needed to compute per-requirement
    // coverage. Mirrors the aggregation the framework detail page does inline.
    const requirementMaps = await db.requirementMap.findMany({
      where: {
        frameworkInstanceId,
        // Tenant scope via Control.organizationId — RequirementMap has no
        // org column. Mirrors page.tsx's existing pattern. Without this,
        // an authenticated auditor on org A could pass org B's framework
        // ID and read its requirement gaps. F-001 / F-002.
        control: { organizationId, deletedAt: null },
        archivedAt: null,
      },
      select: {
        id: true,
        controlId: true,
        requirementId: true,
        requirement: {
          select: {
            id: true,
            identifier: true,
            name: true,
            module: true,
            severity: true,
          },
        },
        evidenceLinks: {
          select: {
            id: true,
            evidenceSubmission: { select: { status: true } },
          },
        },
      },
    });

    const controlIds = [
      ...new Set(requirementMaps.map((rm) => rm.controlId)),
    ];

    // Finding/Risk reach Control only via Task (no direct relation).
    // Policy/Task have direct `controls` arrays.
    const [policies, tasks, findings, risks] = await Promise.all([
      db.policy.findMany({
        where: {
          organizationId,
          controls: { some: { id: { in: controlIds } } },
        },
        select: { id: true, status: true },
      }),
      db.task.findMany({
        where: {
          organizationId,
          controls: { some: { id: { in: controlIds } } },
        },
        select: { id: true, status: true },
      }),
      db.finding.findMany({
        where: {
          organizationId,
          task: { controls: { some: { id: { in: controlIds } } } },
        },
        select: { id: true, status: true, severity: true },
      }),
      db.risk.findMany({
        where: {
          organizationId,
          tasks: { some: { controls: { some: { id: { in: controlIds } } } } },
        },
        select: { id: true, status: true },
      }),
    ]);

    // Per-requirement coverage: requirement is covered if any of its
    // evidence links resolves to an approved EvidenceSubmission; pending if
    // none are approved but at least one is pending.
    type ReqCoverage = {
      requirementId: string;
      identifier: string;
      name: string;
      module: string | null;
      severity: string | null;
      controlId: string;
      approvedCount: number;
      pendingCount: number;
    };

    const coverageByRequirement = new Map<string, ReqCoverage>();
    for (const rm of requirementMaps) {
      let approved = 0;
      let pending = 0;
      for (const link of rm.evidenceLinks) {
        const status = link.evidenceSubmission?.status;
        if (status === 'approved') approved++;
        else if (status === 'pending') pending++;
      }
      const existing = coverageByRequirement.get(rm.requirementId);
      if (existing) {
        existing.approvedCount += approved;
        existing.pendingCount += pending;
      } else {
        coverageByRequirement.set(rm.requirementId, {
          requirementId: rm.requirementId,
          identifier: rm.requirement.identifier,
          name: rm.requirement.name,
          module: rm.requirement.module,
          severity: rm.requirement.severity,
          controlId: rm.controlId,
          approvedCount: approved,
          pendingCount: pending,
        });
      }
    }

    const requirements = [...coverageByRequirement.values()];
    const totalReqs = requirements.length;
    const coveredReqs = requirements.filter((r) => r.approvedCount > 0).length;

    // Scoring weights — global getReadiness uses 30/20/20/15/10/5. We drop
    // vendor (10) + integration (5) here since neither has a Control link;
    // renormalize the remaining 85 to /100 so the score reads on the same
    // scale as the global readiness.
    const completedTasks = tasks.filter((t) => t.status === 'done').length;
    const evidenceScore = tasks.length > 0 ? completedTasks / tasks.length : 1;

    const publishedPolicies = policies.filter((p) => p.status === 'published').length;
    const policyScore =
      policies.length > 0 ? publishedPolicies / policies.length : 1;

    const closedFindings = findings.filter((f) => f.status === 'closed').length;
    const findingScore =
      findings.length > 0 ? closedFindings / findings.length : 1;

    const assessedRisks = risks.filter(
      (r) => r.status === 'closed' || r.status === 'pending',
    ).length;
    const riskScore = risks.length > 0 ? assessedRisks / risks.length : 1;

    const RAW = evidenceScore * 30 + policyScore * 20 + findingScore * 20 + riskScore * 15;
    const overallScore = Math.round((RAW / 85) * 100);

    // Gap summary — same shape as global getReadiness().gaps for UI reuse.
    const gaps: { area: string; description: string; priority: string }[] = [];

    const openFindings = findings.filter((f) => f.status !== 'closed');
    if (openFindings.length > 0) {
      gaps.push({
        area: 'Findings',
        description: `${openFindings.length} findings remain open in this framework`,
        priority: 'high',
      });
    }

    const incompleteTasks = tasks.filter((t) => t.status !== 'done');
    if (incompleteTasks.length > 0) {
      gaps.push({
        area: 'Evidence',
        description: `${incompleteTasks.length} evidence tasks incomplete in this framework`,
        priority: 'high',
      });
    }

    const unpublishedPolicies = policies.filter((p) => p.status !== 'published');
    if (unpublishedPolicies.length > 0) {
      gaps.push({
        area: 'Policies',
        description: `${unpublishedPolicies.length} policies not published for this framework`,
        priority: 'medium',
      });
    }

    const openRisks = risks.filter((r) => r.status === 'open');
    if (openRisks.length > 0) {
      gaps.push({
        area: 'Risks',
        description: `${openRisks.length} risks open in this framework`,
        priority: 'medium',
      });
    }

    // Per-requirement gap list: sort uncovered first (severity desc, identifier asc),
    // then pending (same sort).
    const severityWeight: Record<string, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };
    const requirementGaps = requirements
      .filter((r) => r.approvedCount === 0)
      .map((r) => ({
        requirementId: r.requirementId,
        identifier: r.identifier,
        name: r.name,
        module: r.module,
        severity: r.severity,
        controlId: r.controlId,
        status: (r.pendingCount > 0 ? 'pending' : 'uncovered') as
          | 'pending'
          | 'uncovered',
      }))
      .sort((a, b) => {
        // Uncovered before pending
        if (a.status !== b.status) return a.status === 'uncovered' ? -1 : 1;
        // Then severity desc
        const aw = severityWeight[a.severity ?? ''] ?? 0;
        const bw = severityWeight[b.severity ?? ''] ?? 0;
        if (aw !== bw) return bw - aw;
        // Then identifier asc
        return a.identifier.localeCompare(b.identifier);
      });

    return {
      frameworkInstanceId,
      score: overallScore,
      // /100, but computed from a 85-weight subset (vendor + integration
      // dropped here — neither has a Control link). Consumers comparing
      // to the global readiness should know they're on the same /100
      // scale but exclude those two dimensions.
      scoreMaxWeight: 85,
      coverage: {
        total: totalReqs,
        covered: coveredReqs,
        uncovered: totalReqs - coveredReqs,
        percentage: totalReqs > 0 ? Math.round((coveredReqs / totalReqs) * 100) : 0,
      },
      breakdown: {
        evidence: { score: Math.round(evidenceScore * 100), weight: 35 },
        policies: { score: Math.round(policyScore * 100), weight: 24 },
        findings: { score: Math.round(findingScore * 100), weight: 24 },
        risks: { score: Math.round(riskScore * 100), weight: 17 },
      },
      gaps,
      requirementGaps,
    };
  }
}
