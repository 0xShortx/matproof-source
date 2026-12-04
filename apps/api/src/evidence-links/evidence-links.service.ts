import type { AuthContext } from '@/auth/types';
import { db } from '@matproof/db';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';

const createLinkSchema = z.object({
  evidenceSubmissionId: z.string().min(1),
  controlId: z.string().min(1),
  requirementMapId: z.string().optional(),
  note: z.string().trim().max(500).optional(),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

@Injectable()
export class EvidenceLinksService {
  private readonly logger = new Logger(EvidenceLinksService.name);

  async createLink(params: {
    organizationId: string;
    authContext: AuthContext;
    payload: unknown;
  }) {
    const body = createLinkSchema.parse(params.payload);

    // Validate evidence submission exists and belongs to org
    const submission = await db.evidenceSubmission.findFirst({
      where: {
        id: body.evidenceSubmissionId,
        organizationId: params.organizationId,
      },
    });
    if (!submission) {
      throw new NotFoundException('Evidence submission not found');
    }

    // Validate control exists and belongs to org
    const control = await db.control.findFirst({
      where: {
        id: body.controlId,
        organizationId: params.organizationId,
        deletedAt: null,
      },
    });
    if (!control) {
      throw new NotFoundException('Control not found');
    }

    // If requirementMapId provided, validate it exists and belongs to this control
    if (body.requirementMapId) {
      const reqMap = await db.requirementMap.findFirst({
        where: {
          id: body.requirementMapId,
          controlId: body.controlId,
        },
      });
      if (!reqMap) {
        throw new BadRequestException(
          'Requirement map not found or does not belong to this control',
        );
      }
    }

    return db.evidenceLink.create({
      data: {
        evidenceSubmissionId: body.evidenceSubmissionId,
        controlId: body.controlId,
        requirementMapId: body.requirementMapId || null,
        note: body.note || null,
        linkedById: params.authContext.memberId,
        organizationId: params.organizationId,
      },
      include: {
        evidenceSubmission: {
          select: { id: true, formType: true, status: true, submittedAt: true },
        },
        control: { select: { id: true, name: true } },
        requirementMap: {
          select: {
            id: true,
            requirement: {
              select: { id: true, name: true, identifier: true },
            },
          },
        },
        linkedBy: {
          select: {
            id: true,
            user: { select: { name: true, email: true } },
          },
        },
      },
    });
  }

  async deleteLink(params: {
    id: string;
    organizationId: string;
  }) {
    const link = await db.evidenceLink.findFirst({
      where: {
        id: params.id,
        organizationId: params.organizationId,
      },
    });
    if (!link) {
      throw new NotFoundException('Evidence link not found');
    }

    await db.evidenceLink.delete({ where: { id: params.id } });
    return { success: true };
  }

  async getByControl(params: {
    controlId: string;
    organizationId: string;
    limit?: string;
    offset?: string;
  }) {
    const query = listQuerySchema.parse({
      limit: params.limit,
      offset: params.offset,
    });

    const [links, total] = await Promise.all([
      db.evidenceLink.findMany({
        where: {
          controlId: params.controlId,
          organizationId: params.organizationId,
        },
        include: {
          evidenceSubmission: {
            select: {
              id: true,
              formType: true,
              status: true,
              submittedAt: true,
              data: true,
              submittedBy: {
                select: {
                  id: true,
                  user: { select: { name: true, email: true } },
                },
              },
            },
          },
          requirementMap: {
            select: {
              id: true,
              requirement: {
                select: { id: true, name: true, identifier: true },
              },
            },
          },
          linkedBy: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: query.offset,
      }),
      db.evidenceLink.count({
        where: {
          controlId: params.controlId,
          organizationId: params.organizationId,
        },
      }),
    ]);

    return { links, total };
  }

  async getByRequirement(params: {
    requirementMapId: string;
    organizationId: string;
    limit?: string;
    offset?: string;
  }) {
    const query = listQuerySchema.parse({
      limit: params.limit,
      offset: params.offset,
    });

    const [links, total] = await Promise.all([
      db.evidenceLink.findMany({
        where: {
          requirementMapId: params.requirementMapId,
          organizationId: params.organizationId,
        },
        include: {
          evidenceSubmission: {
            select: {
              id: true,
              formType: true,
              status: true,
              submittedAt: true,
              data: true,
              submittedBy: {
                select: {
                  id: true,
                  user: { select: { name: true, email: true } },
                },
              },
            },
          },
          control: { select: { id: true, name: true } },
          linkedBy: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: query.offset,
      }),
      db.evidenceLink.count({
        where: {
          requirementMapId: params.requirementMapId,
          organizationId: params.organizationId,
        },
      }),
    ]);

    return { links, total };
  }

  async getBySubmission(params: {
    evidenceSubmissionId: string;
    organizationId: string;
  }) {
    return db.evidenceLink.findMany({
      where: {
        evidenceSubmissionId: params.evidenceSubmissionId,
        organizationId: params.organizationId,
      },
      include: {
        control: { select: { id: true, name: true } },
        requirementMap: {
          select: {
            id: true,
            requirement: {
              select: { id: true, name: true, identifier: true, module: true },
            },
            frameworkInstance: {
              select: {
                id: true,
                framework: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCoverage(params: {
    frameworkInstanceId: string;
    organizationId: string;
  }) {
    // Get all requirements for this framework instance via RequirementMap
    const requirementMaps = await db.requirementMap.findMany({
      where: {
        frameworkInstanceId: params.frameworkInstanceId,
        control: {
          organizationId: params.organizationId,
          deletedAt: null,
        },
      },
      include: {
        requirement: {
          select: {
            id: true,
            name: true,
            identifier: true,
            module: true,
            severity: true,
          },
        },
        evidenceLinks: {
          include: {
            evidenceSubmission: {
              select: { id: true, status: true },
            },
          },
        },
      },
    });

    // Deduplicate by requirement ID (a requirement can be mapped to multiple controls)
    const reqMap = new Map<
      string,
      {
        requirementId: string;
        identifier: string;
        name: string;
        module: string | null;
        severity: string | null;
        evidenceCount: number;
        approvedCount: number;
        pendingCount: number;
        rejectedCount: number;
        requirementMapIds: string[];
      }
    >();

    for (const rm of requirementMaps) {
      const existing = reqMap.get(rm.requirementId);
      const approved = rm.evidenceLinks.filter(
        (l) => l.evidenceSubmission.status === 'approved',
      ).length;
      const pending = rm.evidenceLinks.filter(
        (l) => l.evidenceSubmission.status === 'pending',
      ).length;
      const rejected = rm.evidenceLinks.filter(
        (l) => l.evidenceSubmission.status === 'rejected',
      ).length;

      if (existing) {
        existing.evidenceCount += rm.evidenceLinks.length;
        existing.approvedCount += approved;
        existing.pendingCount += pending;
        existing.rejectedCount += rejected;
        existing.requirementMapIds.push(rm.id);
      } else {
        reqMap.set(rm.requirementId, {
          requirementId: rm.requirementId,
          identifier: rm.requirement.identifier,
          name: rm.requirement.name,
          module: rm.requirement.module,
          severity: rm.requirement.severity,
          evidenceCount: rm.evidenceLinks.length,
          approvedCount: approved,
          pendingCount: pending,
          rejectedCount: rejected,
          requirementMapIds: [rm.id],
        });
      }
    }

    const requirements = Array.from(reqMap.values());
    const total = requirements.length;
    const covered = requirements.filter((r) => r.approvedCount > 0).length;
    const pending = requirements.filter(
      (r) => r.approvedCount === 0 && r.pendingCount > 0,
    ).length;
    const uncovered = total - covered - pending;

    return {
      total,
      covered,
      pending,
      uncovered,
      percentage: total > 0 ? Math.round((covered / total) * 100) : 0,
      requirements: requirements.sort((a, b) => {
        // Sort: missing first, then pending, then covered
        const aScore =
          a.approvedCount > 0 ? 2 : a.pendingCount > 0 ? 1 : 0;
        const bScore =
          b.approvedCount > 0 ? 2 : b.pendingCount > 0 ? 1 : 0;
        if (aScore !== bScore) return aScore - bScore;
        return a.identifier.localeCompare(b.identifier);
      }),
    };
  }
}
