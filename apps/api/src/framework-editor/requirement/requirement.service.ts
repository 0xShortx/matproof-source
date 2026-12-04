import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { db } from '@matproof/db';
import { CreateRequirementDto } from './dto/create-requirement.dto';
import { UpdateRequirementDto } from './dto/update-requirement.dto';

// See note in framework.service.ts. The platform framework editor must
// only show platform-shipped requirements (organizationId IS NULL);
// customer custom requirements live exclusively under the org's own
// dashboard.
const PLATFORM_REQ_FILTER = { organizationId: null } as const;
const PLATFORM_FW_FILTER = { organizationId: null } as const;

@Injectable()
export class RequirementService {
  private readonly logger = new Logger(RequirementService.name);

  async findAll(take = 500, skip = 0) {
    return db.frameworkEditorRequirement.findMany({
      where: PLATFORM_REQ_FILTER,
      take,
      skip,
      orderBy: { name: 'asc' },
      include: {
        framework: { select: { id: true, name: true } },
      },
    });
  }

  async findAllForFramework(frameworkId: string) {
    return db.frameworkEditorRequirement.findMany({
      where: { frameworkId, ...PLATFORM_REQ_FILTER },
      orderBy: { name: 'asc' },
      include: {
        controlTemplates: { select: { id: true, name: true } },
      },
    });
  }

  async create(dto: CreateRequirementDto) {
    const framework = await db.frameworkEditorFramework.findFirst({
      where: { id: dto.frameworkId, ...PLATFORM_FW_FILTER },
    });
    if (!framework) {
      throw new NotFoundException(
        `Framework ${dto.frameworkId} not found`,
      );
    }

    const req = await db.frameworkEditorRequirement.create({
      data: {
        frameworkId: dto.frameworkId,
        name: dto.name,
        identifier: dto.identifier ?? '',
        description: dto.description ?? '',
        module: dto.module,
        enforcementDate: dto.enforcementDate ? new Date(dto.enforcementDate) : undefined,
        severity: dto.severity,
        tags: dto.tags ?? [],
      },
    });
    this.logger.log(`Created requirement: ${req.name} (${req.id})`);
    return req;
  }

  async bulkCreate(items: CreateRequirementDto[]) {
    if (items.length === 0) return { created: 0, ids: [] };

    // Validate all frameworks exist (platform-only — customer customs
    // can't be bulk-edited via the framework editor).
    const frameworkIds = [...new Set(items.map((i) => i.frameworkId))];
    const frameworks = await db.frameworkEditorFramework.findMany({
      where: { id: { in: frameworkIds }, ...PLATFORM_FW_FILTER },
      select: { id: true },
    });
    const validIds = new Set(frameworks.map((f) => f.id));
    for (const fid of frameworkIds) {
      if (!validIds.has(fid)) {
        throw new NotFoundException(`Framework ${fid} not found`);
      }
    }

    const created = await db.$transaction(
      items.map((dto) =>
        db.frameworkEditorRequirement.create({
          data: {
            frameworkId: dto.frameworkId,
            name: dto.name,
            identifier: dto.identifier ?? '',
            description: dto.description ?? '',
            module: dto.module,
            enforcementDate: dto.enforcementDate ? new Date(dto.enforcementDate) : undefined,
            severity: dto.severity,
            tags: dto.tags ?? [],
          },
        }),
      ),
    );

    this.logger.log(`Bulk created ${created.length} requirements`);
    return { created: created.length, ids: created.map((r) => r.id) };
  }

  async update(id: string, dto: UpdateRequirementDto) {
    const existing = await db.frameworkEditorRequirement.findFirst({
      where: { id, ...PLATFORM_REQ_FILTER },
    });
    if (!existing) {
      throw new NotFoundException(`Requirement ${id} not found`);
    }

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.identifier !== undefined) data.identifier = dto.identifier;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.module !== undefined) data.module = dto.module;
    if (dto.enforcementDate !== undefined) data.enforcementDate = new Date(dto.enforcementDate);
    if (dto.severity !== undefined) data.severity = dto.severity;
    if (dto.tags !== undefined) data.tags = dto.tags;

    const updated = await db.frameworkEditorRequirement.update({
      where: { id },
      data,
    });
    this.logger.log(`Updated requirement: ${updated.name} (${id})`);
    return updated;
  }

  async delete(id: string) {
    const existing = await db.frameworkEditorRequirement.findFirst({
      where: { id, ...PLATFORM_REQ_FILTER },
    });
    if (!existing) {
      throw new NotFoundException(`Requirement ${id} not found`);
    }

    await db.frameworkEditorRequirement.delete({ where: { id } });
    this.logger.log(`Deleted requirement ${id}`);
    return { message: 'Requirement deleted successfully' };
  }
}
