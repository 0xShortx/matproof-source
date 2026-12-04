'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

const schema = z.object({
  planId: z.string().min(1),
  vendorIds: z.array(z.string()),
  controlIds: z.array(z.string()),
  frameworkInstanceIds: z.array(z.string()),
});

/**
 * Replaces the structured scope of an audit plan.
 *
 * The whole list is sent every time, so one call both adds and removes. Every
 * id is re-checked against the caller's organization before anything is
 * written: `AuditPlanScope` reaches Vendor, Control and FrameworkInstance
 * directly, so an unchecked id would let one tenant name another tenant's rows
 * in its own audit plan.
 *
 * Existing rows are deleted and rewritten rather than diffed. That keeps the
 * write trivially correct, and it is safe because `Workpaper.auditPlanScopeId`
 * is ON DELETE SET NULL — a workpaper survives its scope item being replaced.
 */
export const updateAuditPlanScopeAction = authActionClient
  .metadata({ name: 'update-audit-plan-scope' })
  .schema(schema)
  .action(async ({ parsedInput, ctx }) => {
    const { planId, vendorIds, controlIds, frameworkInstanceIds } = parsedInput;
    const {
      session: { activeOrganizationId },
      user,
    } = ctx;

    if (!user.id || !activeOrganizationId) {
      throw new Error('Invalid user input');
    }

    const plan = await db.auditPlan.findFirst({
      where: { id: planId, organizationId: activeOrganizationId },
      select: { id: true },
    });

    if (!plan) {
      return { success: false as const, error: 'Audit plan not found' };
    }

    const [vendors, controls, frameworkInstances] = await Promise.all([
      db.vendor.findMany({
        where: { id: { in: vendorIds }, organizationId: activeOrganizationId },
        select: { id: true },
      }),
      db.control.findMany({
        where: {
          id: { in: controlIds },
          organizationId: activeOrganizationId,
          deletedAt: null,
        },
        select: { id: true },
      }),
      db.frameworkInstance.findMany({
        where: {
          id: { in: frameworkInstanceIds },
          organizationId: activeOrganizationId,
          deletedAt: null,
        },
        select: { id: true },
      }),
    ]);

    await db.$transaction([
      db.auditPlanScope.deleteMany({ where: { auditPlanId: planId } }),
      db.auditPlanScope.createMany({
        data: [
          ...vendors.map((v) => ({ auditPlanId: planId, vendorId: v.id })),
          ...controls.map((c) => ({ auditPlanId: planId, controlId: c.id })),
          ...frameworkInstances.map((f) => ({
            auditPlanId: planId,
            frameworkInstanceId: f.id,
          })),
        ],
      }),
    ]);

    const headersList = await headers();
    let path = headersList.get('x-pathname') || headersList.get('referer') || '';
    path = path.replace(/\/[a-z]{2}\//, '/');
    revalidatePath(path);

    return {
      success: true as const,
      counts: {
        vendors: vendors.length,
        controls: controls.length,
        frameworks: frameworkInstances.length,
      },
    };
  });
