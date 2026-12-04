import 'server-only';

import { auth } from '@/utils/auth';
import { Prisma } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import type { ControlStatusFilter, GetControlSchema } from './validations';

const controlInclude = {
  policies: {
    select: {
      status: true,
      id: true,
      name: true,
    },
  },
  tasks: {
    select: {
      id: true,
      title: true,
      status: true,
    },
  },
  // `where` is not decoration. The archive filter in packages/db/src/client.ts
  // rewrites the top-level query only, so without this the Frameworks column
  // listed frameworks whose mapping to this control had already been archived
  // by a framework sync.
  requirementsMapped: {
    where: { archivedAt: null },
    include: {
      frameworkInstance: {
        include: {
          framework: true,
        },
      },
      requirement: {
        select: {
          name: true,
          identifier: true,
        },
      },
    },
  },
} satisfies Prisma.ControlInclude;

export type ControlWithRelations = Prisma.ControlGetPayload<{
  include: typeof controlInclude;
}>;

export interface GetControlsResult {
  data: ControlWithRelations[];
  pageCount: number;
  total: number;
}

/**
 * Control has no `createdAt` column, and it never had a `lastUpdated` one.
 * An unknown sort id from the URL used to reach Prisma and throw, and the
 * old catch-all turned that into an empty list. Sort ids are checked instead.
 */
const SORTABLE_COLUMNS: readonly string[] = ['name', 'lastReviewDate', 'nextReviewDate'];

const CLOSED_TASK_STATUSES = ['done', 'not_relevant'] as const;

// `getControlStatus` in ../lib/utils.ts derives the status the table shows
// from the linked policies and tasks. These predicates say the same thing in
// SQL. Change both together or the filter and the badge drift apart.
const everyPolicyPublished: Prisma.ControlWhereInput = {
  policies: { none: { status: { not: 'published' } } },
};
const anyPolicyUnpublished: Prisma.ControlWhereInput = {
  policies: { some: { status: { not: 'published' } } },
};
const everyTaskClosed: Prisma.ControlWhereInput = {
  tasks: { none: { status: { notIn: [...CLOSED_TASK_STATUSES] } } },
};
const anyTaskOpen: Prisma.ControlWhereInput = {
  tasks: { some: { status: { notIn: [...CLOSED_TASK_STATUSES] } } },
};
const hasNoTasks: Prisma.ControlWhereInput = { tasks: { none: {} } };
const hasTasks: Prisma.ControlWhereInput = { tasks: { some: {} } };

function statusWhere(status: ControlStatusFilter | null): Prisma.ControlWhereInput | null {
  switch (status) {
    case 'completed':
      // every policy published AND every task closed
      return { AND: [everyPolicyPublished, everyTaskClosed] };
    case 'not_started':
      // a policy is unpublished AND (a task is open OR there is no task)
      return { AND: [anyPolicyUnpublished, { OR: [anyTaskOpen, hasNoTasks] }] };
    case 'in_progress':
      // everything the other two branches do not claim
      return {
        OR: [
          { AND: [everyPolicyPublished, anyTaskOpen] },
          { AND: [anyPolicyUnpublished, hasTasks, everyTaskClosed] },
        ],
      };
    default:
      return null;
  }
}

async function requireOrganizationId(): Promise<string> {
  const session = await auth.api.getSession({ headers: await headers() });
  const organizationId = session?.session.activeOrganizationId;

  if (!organizationId) {
    throw new Error('No active organization');
  }

  return organizationId;
}

export async function getControls(input: GetControlSchema): Promise<GetControlsResult> {
  const organizationId = await requireOrganizationId();
  const status = statusWhere(input.status);

  const where: Prisma.ControlWhereInput = {
    organizationId,
    deletedAt: null,
    ...(input.name
      ? { name: { contains: input.name, mode: Prisma.QueryMode.insensitive } }
      : {}),
    ...(input.frameworkInstanceId
      ? { requirementsMapped: { some: { frameworkInstanceId: input.frameworkInstanceId } } }
      : {}),
    ...(status ?? {}),
  };

  const perPage = Math.min(Math.max(input.perPage, 1), 100);
  const page = Math.max(input.page, 1);

  const orderBy = input.sort
    .filter((sort) => SORTABLE_COLUMNS.includes(String(sort.id)))
    .map(
      (sort) =>
        ({ [sort.id]: sort.desc ? 'desc' : 'asc' }) as Prisma.ControlOrderByWithRelationInput,
    );

  // No try/catch. A failed query now reaches the route error boundary instead
  // of looking like an organization with no controls.
  const [data, total] = await Promise.all([
    db.control.findMany({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [{ name: 'asc' }],
      skip: (page - 1) * perPage,
      take: perPage,
      include: controlInclude,
    }),
    db.control.count({ where }),
  ]);

  return { data, pageCount: Math.max(1, Math.ceil(total / perPage)), total };
}

export interface FrameworkFilterOption {
  id: string;
  name: string;
}

/** The frameworks this organization has adopted, for the framework filter. */
export async function getControlFrameworkOptions(): Promise<FrameworkFilterOption[]> {
  const organizationId = await requireOrganizationId();

  const instances = await db.frameworkInstance.findMany({
    where: { organizationId },
    select: { id: true, framework: { select: { name: true } } },
  });

  return instances
    .map((instance) => ({ id: instance.id, name: instance.framework.name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}
