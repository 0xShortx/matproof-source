import { auth } from '@/utils/auth';
import { Departments, TaskStatus } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { z } from 'zod';

/**
 * Evidence tools. The UI calls these records "Evidence"; the table, the route
 * and the API still call them tasks. Both words appear in the descriptions on
 * purpose, so the model answers "where are my tasks?" and "where is my
 * evidence?" with the same tool. See docs/beta-feedback-2026-08/03-navigation-naming.md.
 */
export function getTaskTools() {
  return {
    getTasks,
    getTaskById,
  };
}

/** Row cap. The assistant summarises; it does not page. */
const MAX_ROWS = 100;

export const getTasks = {
  description:
    'List the evidence items (also called tasks) of the organization. ' +
    'Use this for any question about tasks, evidence, to-dos or what is due. ' +
    'Supports filtering by status, department, assignee and control.',
  inputSchema: z.object({
    status: z.enum(Object.values(TaskStatus) as [TaskStatus, ...TaskStatus[]]).optional(),
    department: z.enum(Object.values(Departments) as [Departments, ...Departments[]]).optional(),
    assigneeId: z.string().optional(),
    controlId: z.string().optional().describe('Only tasks that belong to this control'),
    search: z.string().optional().describe('Case-insensitive match on the title'),
  }),
  execute: async ({
    status,
    department,
    assigneeId,
    controlId,
    search,
  }: {
    status?: TaskStatus;
    department?: Departments;
    assigneeId?: string;
    controlId?: string;
    search?: string;
  }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const tasks = await db.task.findMany({
      where: {
        organizationId: session.session.activeOrganizationId,
        deletedAt: null,
        archivedAt: null,
        status,
        department,
        assigneeId,
        ...(controlId ? { controls: { some: { id: controlId } } } : {}),
        ...(search ? { title: { contains: search, mode: 'insensitive' as const } } : {}),
      },
      select: {
        id: true,
        title: true,
        status: true,
        frequency: true,
        department: true,
        assigneeId: true,
        reviewDate: true,
        requiresEvidence: true,
      },
      orderBy: { order: 'asc' },
      take: MAX_ROWS,
    });

    if (tasks.length === 0) {
      return { tasks: [], message: 'No evidence items found' };
    }

    return { tasks, truncated: tasks.length === MAX_ROWS };
  },
};

export const getTaskById = {
  description:
    'Get one evidence item (task) by id, with its controls, vendors and findings. ' +
    'Get the id from getTasks first.',
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }: { id: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const task = await db.task.findFirst({
      where: { id, organizationId: session.session.activeOrganizationId, deletedAt: null },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        frequency: true,
        department: true,
        assigneeId: true,
        reviewDate: true,
        lastCompletedAt: true,
        requiresEvidence: true,
        automationStatus: true,
        controls: { select: { id: true, name: true } },
        vendors: { select: { id: true, name: true } },
        findings: { select: { id: true, status: true, severity: true, content: true } },
      },
    });

    if (!task) {
      return { task: null, message: 'Evidence item not found' };
    }

    return { task };
  },
};
