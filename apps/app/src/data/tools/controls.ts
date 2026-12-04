import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { z } from 'zod';

/**
 * Control tools.
 *
 * `getControlById` returns the policies, the evidence items and the evidence
 * links of one control in a single call. Malte asked for both the evidence
 * links and the policy mapping here, because "is this control covered?" is the
 * question a user actually asks, and answering it from three separate tools
 * costs three round trips.
 */
export function getControlTools() {
  return {
    getControls,
    getControlById,
  };
}

const MAX_ROWS = 200;

export const getControls = {
  description:
    'List the controls of the organization with their review dates. ' +
    'Use this for questions about controls, control coverage or what is up for review.',
  inputSchema: z.object({
    search: z.string().optional().describe('Case-insensitive match on the control name'),
  }),
  execute: async ({ search }: { search?: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const controls = await db.control.findMany({
      where: {
        organizationId: session.session.activeOrganizationId,
        deletedAt: null,
        archivedAt: null,
        ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
      },
      select: {
        id: true,
        name: true,
        description: true,
        lastReviewDate: true,
        nextReviewDate: true,
      },
      orderBy: { name: 'asc' },
      take: MAX_ROWS,
    });

    if (controls.length === 0) {
      return { controls: [], message: 'No controls found' };
    }

    return { controls, truncated: controls.length === MAX_ROWS };
  },
};

export const getControlById = {
  description:
    'Get one control by id with everything that covers it: its policies, its evidence items ' +
    '(tasks), its linked evidence and the framework requirements it maps to. ' +
    'Get the id from getControls first.',
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }: { id: string }) => {
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.session.activeOrganizationId) {
      return { error: 'Unauthorized' };
    }

    const control = await db.control.findFirst({
      where: { id, organizationId: session.session.activeOrganizationId, deletedAt: null },
      select: {
        id: true,
        name: true,
        description: true,
        lastReviewDate: true,
        nextReviewDate: true,
        policies: { select: { id: true, name: true, status: true } },
        tasks: {
          where: { deletedAt: null, archivedAt: null },
          select: { id: true, title: true, status: true },
        },
        evidenceLinks: {
          select: {
            id: true,
            note: true,
            createdAt: true,
            evidenceSubmission: { select: { id: true } },
          },
        },
        requirementsMapped: {
          where: { archivedAt: null },
          select: {
            id: true,
            requirement: {
              select: {
                identifier: true,
                name: true,
                framework: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!control) {
      return { control: null, message: 'Control not found' };
    }

    return {
      control,
      coverage: {
        policies: control.policies.length,
        tasks: control.tasks.length,
        evidenceLinks: control.evidenceLinks.length,
        requirements: control.requirementsMapped.length,
      },
    };
  },
};
