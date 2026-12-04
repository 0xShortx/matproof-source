'use server';

import type { Control, PolicyStatus, RequirementMap } from '@db';
import { db } from '@db/server';
import type { FrameworkInstanceWithControls } from '../types';

export const getSingleFrameworkInstanceWithControls = async ({
  organizationId,
  frameworkInstanceId,
}: {
  organizationId: string;
  frameworkInstanceId: string;
}): Promise<FrameworkInstanceWithControls | null> => {
  const frameworkInstanceFromDb = await db.frameworkInstance.findUnique({
    where: {
      organizationId,
      id: frameworkInstanceId,
    },
    include: {
      framework: true,
      // The soft-delete / sync-archive Prisma extension only rewrites the
      // top-level `where`; a relation `include` slips straight past it (see
      // packages/db/src/client.ts). Without these filters the page showed
      // controls a framework sync had archived next to the live ones — the
      // same control name twice — and kept listing requirement mappings the
      // framework no longer makes, which is what made the ISO 27001 mapping
      // look inconsistent. Every filter here is explicit for that reason.
      requirementsMapped: {
        where: {
          archivedAt: null,
          control: { deletedAt: null, archivedAt: null },
        },
        include: {
          control: {
            include: {
              policies: {
                select: {
                  id: true,
                  name: true,
                  status: true,
                },
              },
              requirementsMapped: { where: { archivedAt: null } },
            },
          },
        },
      },
    },
  });

  if (!frameworkInstanceFromDb) {
    return null;
  }

  const controlsMap = new Map<
    string,
    Control & {
      policies: Array<{ id: string; name: string; status: PolicyStatus }>;
      requirementsMapped: RequirementMap[];
    }
  >();

  frameworkInstanceFromDb.requirementsMapped.forEach((rm) => {
    if (rm.control) {
      const { requirementsMapped: _, ...controlData } = rm.control;
      if (!controlsMap.has(rm.control.id)) {
        controlsMap.set(rm.control.id, {
          ...controlData,
          policies: rm.control.policies || [],
          requirementsMapped: rm.control.requirementsMapped || [],
        });
      }
    }
  });
  const { requirementsMapped, ...restOfFi } = frameworkInstanceFromDb;

  return {
    ...restOfFi,
    controls: Array.from(controlsMap.values()),
  };
};
