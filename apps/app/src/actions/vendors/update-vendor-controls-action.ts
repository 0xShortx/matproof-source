'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

const updateVendorControlsSchema = z.object({
  vendorId: z.string().min(1),
  controlIds: z.array(z.string()),
});

/**
 * Sets the controls that cover a vendor.
 *
 * `set` replaces the whole list, so the same call links and unlinks. Both the
 * vendor and every control are re-checked against the caller's active
 * organization first: `set` would otherwise happily connect a control from
 * another tenant given its id.
 */
export const updateVendorControlsAction = authActionClient
  .inputSchema(updateVendorControlsSchema)
  .metadata({
    name: 'update-vendor-controls',
    track: {
      event: 'update-vendor-controls',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { vendorId, controlIds } = parsedInput;
    const {
      session: { activeOrganizationId },
      user,
    } = ctx;

    if (!user.id || !activeOrganizationId) {
      throw new Error('Invalid user input');
    }

    try {
      const vendor = await db.vendor.findFirst({
        where: { id: vendorId, organizationId: activeOrganizationId },
        select: { id: true },
      });

      if (!vendor) {
        return { success: false, error: 'Vendor not found' };
      }

      // Only ids that belong to this organization survive. A caller cannot
      // reach across tenants by passing a foreign control id.
      const ownedControls = await db.control.findMany({
        where: {
          id: { in: controlIds },
          organizationId: activeOrganizationId,
          deletedAt: null,
        },
        select: { id: true },
      });

      await db.vendor.update({
        where: { id: vendorId },
        data: {
          controls: {
            set: ownedControls.map((control) => ({ id: control.id })),
          },
        },
      });

      const headersList = await headers();
      let path = headersList.get('x-pathname') || headersList.get('referer') || '';
      path = path.replace(/\/[a-z]{2}\//, '/');
      revalidatePath(path);

      return { success: true, linked: ownedControls.length };
    } catch (error) {
      console.error('Failed to update vendor controls:', error);
      return { success: false, error: 'Failed to update vendor controls' };
    }
  });
