import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { db, Prisma } from '@db';
import {
  buildUpdatePreview,
  type InstanceControl,
  type InstancePolicy,
  type InstanceTask,
} from './framework-versioning/framework-update-preview';
import type { FrameworkManifest } from './framework-versioning/manifest.types';

@Injectable()
export class FrameworksService {
  /**
   * Returns the currently-pinned and latest-published versions for a
   * framework instance, plus a flag indicating whether an update is
   * available. Used by the customer-facing "update available" banner.
   */
  async getUpdateStatus(params: {
    organizationId: string;
    frameworkInstanceId: string;
  }) {
    const instance = await db.frameworkInstance.findUnique({
      where: { id: params.frameworkInstanceId },
      include: { currentVersion: { select: { id: true, version: true } } },
    });
    if (!instance || instance.organizationId !== params.organizationId) {
      throw new NotFoundException('Framework instance not found');
    }
    if (!instance.frameworkId) {
      return { currentVersion: null, latestVersion: null, updateAvailable: false };
    }

    const latest = await db.frameworkVersion.findFirst({
      where: { frameworkId: instance.frameworkId },
      orderBy: { publishedAt: 'desc' },
      select: { id: true, version: true, publishedAt: true, releaseNotes: true },
    });

    return {
      currentVersion: instance.currentVersion,
      latestVersion: latest,
      updateAvailable: latest !== null && latest.id !== instance.currentVersion?.id,
    };
  }

  /**
   * Compute a structured preview of what would change if the instance synced
   * to its framework's latest version. Pure call into the engine — does not
   * mutate state.
   */
  async getUpdatePreview(params: {
    organizationId: string;
    frameworkInstanceId: string;
  }) {
    const instance = await db.frameworkInstance.findUnique({
      where: { id: params.frameworkInstanceId },
      include: { currentVersion: true },
    });
    if (!instance || instance.organizationId !== params.organizationId) {
      throw new NotFoundException('Framework instance not found');
    }
    if (!instance.currentVersion) {
      throw new BadRequestException('Instance is not on any version');
    }

    const latest = await db.frameworkVersion.findFirst({
      where: { frameworkId: instance.frameworkId! },
      orderBy: { publishedAt: 'desc' },
    });
    if (!latest || latest.id === instance.currentVersionId) {
      throw new NotFoundException('No update available');
    }

    const fromManifest = instance.currentVersion.manifest as unknown as FrameworkManifest;
    const toManifest = latest.manifest as unknown as FrameworkManifest;

    const templateControlIds = [
      ...new Set([
        ...fromManifest.controls.map((c) => c.id),
        ...toManifest.controls.map((c) => c.id),
      ]),
    ];
    const templatePolicyIds = [
      ...new Set([
        ...fromManifest.policies.map((p) => p.id),
        ...toManifest.policies.map((p) => p.id),
      ]),
    ];
    const templateTaskIds = [
      ...new Set([
        ...fromManifest.tasks.map((t) => t.id),
        ...toManifest.tasks.map((t) => t.id),
      ]),
    ];

    // Reads explicitly include `archivedAt: null` so the auto-filter
    // extension doesn't double-up. Keeps intent visible in the query.
    const [instanceControls, instancePolicies, instanceTasks] = await Promise.all([
      db.control.findMany({
        where: {
          organizationId: params.organizationId,
          controlTemplateId: { in: templateControlIds },
          archivedAt: null,
        },
      }),
      db.policy.findMany({
        where: {
          organizationId: params.organizationId,
          policyTemplateId: { in: templatePolicyIds },
          archivedAt: null,
        },
      }),
      db.task.findMany({
        where: {
          organizationId: params.organizationId,
          taskTemplateId: { in: templateTaskIds },
          archivedAt: null,
        },
      }),
    ]);

    return buildUpdatePreview({
      fromManifest,
      toManifest,
      instanceControls: instanceControls.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (c: any): InstanceControl => ({
          id: c.id,
          controlTemplateId: c.controlTemplateId,
          name: c.name,
          description: c.description,
        }),
      ),
      instanceTasks: instanceTasks.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (t: any): InstanceTask => ({
          id: t.id,
          taskTemplateId: t.taskTemplateId,
          title: t.title,
          description: t.description,
          frequency: t.frequency,
          department: t.department,
        }),
      ),
      instancePolicies: instancePolicies.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (p: any): InstancePolicy => ({
          id: p.id,
          policyTemplateId: p.policyTemplateId,
          name: p.name,
          description: p.description,
          content: p.content,
          frequency: p.frequency,
          department: p.department,
          status: p.status,
        }),
      ),
      fromVersionLabel: {
        id: instance.currentVersion.id,
        version: instance.currentVersion.version,
      },
      toVersionLabel: { id: latest.id, version: latest.version },
      releaseNotes: latest.releaseNotes,
    });
  }

  /**
   * List FrameworkSyncOperation rows (sync + rollback events) for an
   * instance, newest first. Used by the customer-facing sync history
   * panel and the rollback affordance window.
   */
  async getSyncHistory(params: {
    organizationId: string;
    frameworkInstanceId: string;
  }) {
    const instance = await db.frameworkInstance.findUnique({
      where: { id: params.frameworkInstanceId },
    });
    if (!instance || instance.organizationId !== params.organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    return db.frameworkSyncOperation.findMany({
      where: { frameworkInstanceId: params.frameworkInstanceId },
      orderBy: { performedAt: 'desc' },
      select: {
        id: true,
        kind: true,
        performedAt: true,
        performedById: true,
        performedBy: {
          select: {
            id: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
        rollbackExpiresAt: true,
        rolledBackByOperationId: true,
        fromVersion: { select: { id: true, version: true } },
        toVersion: { select: { id: true, version: true } },
        summary: true,
      },
    });
  }

  /**
   * Create a customer-owned custom framework. Spawns the
   * FrameworkEditorFramework row + a matching FrameworkInstance for the
   * org so the custom framework shows up in the org's framework list
   * immediately — no separate "enable" step.
   *
   * Used for DORA/NIS2 country-specific overlays the customer builds
   * themselves without forking the platform.
   */
  async createCustom(
    organizationId: string,
    input: { name: string; description: string; version?: string },
  ) {
    return db.$transaction(async (tx) => {
      const framework = await tx.frameworkEditorFramework.create({
        data: {
          name: input.name,
          description: input.description,
          version: input.version ?? '1.0',
          // Custom frameworks are not surfaced on platform-wide
          // listings (visible governs platform-wide visibility). The
          // org-scoping via organizationId is what makes it visible to
          // the owning org.
          visible: false,
          organizationId,
        },
      });

      const instance = await tx.frameworkInstance.create({
        data: {
          organizationId,
          frameworkId: framework.id,
        },
        include: { framework: true },
      });

      return instance;
    });
  }

  /**
   * Add a single new custom requirement to a framework instance. The
   * requirement is org-scoped (organizationId set) so it lives only on
   * this org's view of the framework — even if other orgs ever pin to
   * the same FrameworkEditorFramework, they won't see it.
   */
  async createRequirement(
    frameworkInstanceId: string,
    organizationId: string,
    input: { name: string; identifier: string; description: string },
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    return db.frameworkEditorRequirement.create({
      data: {
        name: input.name,
        identifier: input.identifier,
        description: input.description,
        frameworkId: fi.frameworkId,
        organizationId,
      },
    });
  }

  /**
   * Clone existing requirements (from any platform framework, or from
   * this org's other custom frameworks) into this framework. Used for
   * country-overlay flows that re-use upstream NIS2 / DORA requirements
   * but live under a customer-owned framework.
   *
   * Source requirements must be either platform (organizationId IS
   * NULL) or owned by THIS org — never another org's customs.
   */
  async linkRequirements(
    frameworkInstanceId: string,
    organizationId: string,
    requirementIds: string[],
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const sources = await db.frameworkEditorRequirement.findMany({
      where: {
        id: { in: requirementIds },
        OR: [{ organizationId: null }, { organizationId }],
      },
    });

    if (sources.length === 0) {
      throw new BadRequestException('No valid requirements to link');
    }

    const created = await db.frameworkEditorRequirement.createManyAndReturn({
      data: sources.map((r) => ({
        name: r.name,
        identifier: r.identifier,
        description: r.description,
        frameworkId: fi.frameworkId,
        organizationId,
      })),
    });

    return { count: created.length, requirements: created };
  }

  /**
   * Edit a customer-owned custom framework (name, description, version).
   * Refuses to touch platform frameworks (organizationId IS NULL) — those
   * evolve via versioning, not ad-hoc edits.
   */
  async updateCustom(
    frameworkInstanceId: string,
    organizationId: string,
    input: { name?: string; description?: string; version?: string },
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const fw = await db.frameworkEditorFramework.findUnique({
      where: { id: fi.frameworkId },
      select: { id: true, organizationId: true },
    });
    if (!fw || fw.organizationId !== organizationId) {
      throw new BadRequestException(
        'Only custom frameworks can be edited from the customer dashboard',
      );
    }

    return db.frameworkEditorFramework.update({
      where: { id: fw.id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && {
          description: input.description,
        }),
        ...(input.version !== undefined && { version: input.version }),
      },
    });
  }

  /**
   * Delete a customer-owned custom framework. Refuses platform
   * frameworks. Cascade rules on FrameworkEditorFramework's children:
   *
   *   - FrameworkInstance.framework      → onDelete: Cascade ✓
   *   - FrameworkVersion.framework       → onDelete: Cascade ✓
   *   - SOAFrameworkConfiguration.framework → onDelete: Cascade ✓
   *   - SOADocument.framework            → onDelete: Cascade ✓
   *   - FrameworkEditorRequirement.framework → NO cascade  ✗
   *   - AuditProgram.framework           → nullable, default behavior
   *   - TimelineTemplate.framework       → no cascade
   *
   * Therefore we delete FrameworkEditorRequirement rows manually first
   * inside a transaction (matches the framework-editor's platform
   * delete pattern). Any AuditProgram / TimelineTemplate references
   * are unlikely on a customer-built custom framework but if they
   * exist would block this with P2003 — falls through to the
   * try/catch with a clear error.
   */
  async deleteCustom(frameworkInstanceId: string, organizationId: string) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { id: true, frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const fw = await db.frameworkEditorFramework.findUnique({
      where: { id: fi.frameworkId },
      select: { id: true, organizationId: true },
    });
    if (!fw || fw.organizationId !== organizationId) {
      throw new BadRequestException(
        'Only custom frameworks can be deleted from the customer dashboard',
      );
    }

    try {
      await db.$transaction([
        // Manually delete requirements first — no FK cascade from the
        // parent framework. RequirementMap rows pointing to these
        // requirements DO cascade automatically via the `requirement`
        // relation, so we don't need to touch RequirementMap.
        db.frameworkEditorRequirement.deleteMany({
          where: { frameworkId: fw.id },
        }),
        // The framework itself — cascades to FrameworkInstance,
        // FrameworkVersion, SOA*, leaving the org with no leftover
        // references to a deleted framework.
        db.frameworkEditorFramework.delete({ where: { id: fw.id } }),
      ]);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException(
          'Cannot delete framework: it is still referenced by an audit program or timeline template. Detach those first.',
        );
      }
      throw error;
    }

    return { deleted: true };
  }

  /**
   * Edit a customer-owned custom requirement. Source of truth is the
   * FrameworkEditorRequirement record itself — only org-owned ones are
   * editable, never platform built-ins.
   */
  async updateRequirement(
    frameworkInstanceId: string,
    requirementId: string,
    organizationId: string,
    input: { name?: string; identifier?: string; description?: string },
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const req = await db.frameworkEditorRequirement.findUnique({
      where: { id: requirementId },
      select: { id: true, frameworkId: true, organizationId: true },
    });
    if (
      !req ||
      req.frameworkId !== fi.frameworkId ||
      req.organizationId !== organizationId
    ) {
      throw new NotFoundException('Requirement not found or not editable');
    }

    return db.frameworkEditorRequirement.update({
      where: { id: req.id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.identifier !== undefined && { identifier: input.identifier }),
        ...(input.description !== undefined && {
          description: input.description,
        }),
      },
    });
  }

  /**
   * Delete a customer-owned custom requirement (and the
   * RequirementMap rows that pinned it to controls in this framework).
   */
  async deleteRequirement(
    frameworkInstanceId: string,
    requirementId: string,
    organizationId: string,
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const req = await db.frameworkEditorRequirement.findUnique({
      where: { id: requirementId },
      select: { id: true, frameworkId: true, organizationId: true },
    });
    if (
      !req ||
      req.frameworkId !== fi.frameworkId ||
      req.organizationId !== organizationId
    ) {
      throw new NotFoundException('Requirement not found or not deletable');
    }

    await db.frameworkEditorRequirement.delete({ where: { id: req.id } });
    return { deleted: true };
  }

  /**
   * Unlink a control from a requirement on a framework instance.
   * Removes the RequirementMap row. Available on custom frameworks
   * (where the customer owns both ends); on platform frameworks the
   * mapping is sync-driven and not user-editable.
   */
  async unlinkControlFromRequirement(
    frameworkInstanceId: string,
    requirementId: string,
    controlId: string,
    organizationId: string,
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { id: true, frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const fw = await db.frameworkEditorFramework.findUnique({
      where: { id: fi.frameworkId },
      select: { organizationId: true },
    });
    if (!fw || fw.organizationId !== organizationId) {
      throw new BadRequestException(
        'Unlinking is only available on custom frameworks',
      );
    }

    const result = await db.requirementMap.deleteMany({
      where: { frameworkInstanceId, requirementId, controlId },
    });

    return { deleted: result.count };
  }

  /**
   * Link existing org controls to a requirement on a framework instance
   * via RequirementMap. Idempotent: skipDuplicates=true — re-linking
   * the same control is a no-op.
   */
  async linkControlsToRequirement(
    frameworkInstanceId: string,
    requirementKey: string,
    organizationId: string,
    controlIds: string[],
  ) {
    const fi = await db.frameworkInstance.findUnique({
      where: { id: frameworkInstanceId },
      select: { id: true, frameworkId: true, organizationId: true },
    });
    if (!fi || fi.organizationId !== organizationId) {
      throw new NotFoundException('Framework instance not found');
    }

    const requirement = await db.frameworkEditorRequirement.findFirst({
      where: { id: requirementKey, frameworkId: fi.frameworkId },
    });
    if (!requirement) {
      throw new NotFoundException('Requirement not found');
    }

    const controls = await db.control.findMany({
      where: { id: { in: controlIds }, organizationId },
      select: { id: true },
    });
    if (controls.length === 0) {
      throw new BadRequestException('No valid controls to link');
    }

    await db.requirementMap.createMany({
      data: controls.map((c) => ({
        controlId: c.id,
        requirementId: requirementKey,
        frameworkInstanceId,
      })),
      skipDuplicates: true,
    });

    return { count: controls.length };
  }
}
