import { auth } from '@/utils/auth';
import { FindingSeverity, FindingStatus } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { z } from 'zod';

export function getAuditTools() {
  return {
    getAuditPrograms,
    getAuditPlanById,
    getFindings,
  };
}

const MAX_ROWS = 100;

export const getAuditPrograms = {
  description:
    'List the audit programs of the organization with their plans. Use this for questions ' +
    'about internal audit, audit planning, audit scope or the audit calendar.',
  inputSchema: z.object({
    year: z.number().int().optional(),
  }),
  execute: async ({ year }: { year?: number }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const programs = await db.auditProgram.findMany({
      where: { organizationId: session.session.activeOrganizationId, year },
      select: {
        id: true,
        name: true,
        status: true,
        frequency: true,
        year: true,
        startDate: true,
        endDate: true,
        framework: { select: { name: true } },
        plans: {
          select: {
            id: true,
            name: true,
            status: true,
            auditType: true,
            startDate: true,
            endDate: true,
          },
        },
      },
      orderBy: { year: 'desc' },
      take: MAX_ROWS,
    });

    if (programs.length === 0) {
      return { auditPrograms: [], message: 'No audit programs found' };
    }

    return { auditPrograms: programs };
  },
};

export const getAuditPlanById = {
  description:
    'Get one audit plan by id with its scope, its auditors, its workpapers and its findings. ' +
    'Get the id from getAuditPrograms first.',
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }: { id: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const plan = await db.auditPlan.findFirst({
      where: { id, organizationId: session.session.activeOrganizationId },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        auditType: true,
        scope: true,
        objectives: true,
        methodology: true,
        startDate: true,
        endDate: true,
        fieldworkStart: true,
        fieldworkEnd: true,
        auditProgram: { select: { id: true, name: true, year: true } },
        assignments: { select: { id: true, role: true, area: true, memberId: true } },
        workpapers: { select: { id: true, title: true, area: true, status: true, reference: true } },
        planFindings: {
          select: {
            finding: {
              select: { id: true, status: true, severity: true, content: true, dueDate: true },
            },
          },
        },
      },
    });

    if (!plan) {
      return { auditPlan: null, message: 'Audit plan not found' };
    }

    return { auditPlan: plan };
  },
};

export const getFindings = {
  description:
    'List the findings of the organization. Use this for questions about open findings, ' +
    'gaps, non-conformities, corrective actions or what an auditor raised.',
  inputSchema: z.object({
    status: z.enum(Object.values(FindingStatus) as [FindingStatus, ...FindingStatus[]]).optional(),
    severity: z
      .enum(Object.values(FindingSeverity) as [FindingSeverity, ...FindingSeverity[]])
      .optional(),
  }),
  execute: async ({ status, severity }: { status?: FindingStatus; severity?: FindingSeverity }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const findings = await db.finding.findMany({
      where: { organizationId: session.session.activeOrganizationId, status, severity },
      select: {
        id: true,
        type: true,
        status: true,
        severity: true,
        findingClass: true,
        content: true,
        dueDate: true,
        closedAt: true,
        task: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_ROWS,
    });

    if (findings.length === 0) {
      return { findings: [], message: 'No findings found' };
    }

    return { findings, truncated: findings.length === MAX_ROWS };
  },
};
