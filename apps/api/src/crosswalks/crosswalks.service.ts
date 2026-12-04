import { Injectable, Logger } from '@nestjs/common';
import { db } from '@matproof/db';

/**
 * Read-only access to the platform-curated cross-framework requirement
 * crosswalks (ISO 42001 ↔ EU AI Act, ISO 27001 ↔ ISO 42001, etc.).
 *
 * Crosswalks are seeded as platform reference data (not org-scoped). The
 * service surfaces both directions of every mapping so the UI can show
 * "this requirement is satisfied by N other requirements" or "this
 * requirement helps satisfy M other requirements" without two queries.
 */
@Injectable()
export class CrosswalksService {
  private readonly logger = new Logger(CrosswalksService.name);

  async listAll() {
    const rows = await db.requirementCrosswalk.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        sourceRequirement: {
          select: {
            id: true,
            name: true,
            identifier: true,
            framework: { select: { id: true, name: true } },
          },
        },
        targetRequirement: {
          select: {
            id: true,
            name: true,
            identifier: true,
            framework: { select: { id: true, name: true } },
          },
        },
      },
    });

    return {
      data: rows,
      total: rows.length,
    };
  }

  async findByRequirement(requirementId: string) {
    // We return both directions: crosswalks where this requirement is the
    // SOURCE (this requirement's evidence helps satisfy others) and crosswalks
    // where this requirement is the TARGET (other requirements' evidence
    // helps satisfy this one). UIs typically render these in two columns.
    const [outgoing, incoming] = await Promise.all([
      db.requirementCrosswalk.findMany({
        where: { sourceRequirementId: requirementId },
        include: {
          targetRequirement: {
            select: {
              id: true,
              name: true,
              identifier: true,
              framework: { select: { id: true, name: true } },
            },
          },
        },
      }),
      db.requirementCrosswalk.findMany({
        where: { targetRequirementId: requirementId },
        include: {
          sourceRequirement: {
            select: {
              id: true,
              name: true,
              identifier: true,
              framework: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);

    return {
      requirementId,
      outgoing, // "this requirement satisfies these other requirements"
      incoming, // "these other requirements satisfy this one"
    };
  }
}
