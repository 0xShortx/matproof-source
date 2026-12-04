import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { db } from '@matproof/db';
import { FriaStatus, type Prisma } from '@matproof/db';
import { runs, tasks } from '@trigger.dev/sdk/v3';
import { jsPDF } from 'jspdf';
import { CreateFriaDto } from './dto/create-fria.dto';
import { UpdateFriaDto } from './dto/update-fria.dto';
import { ListFriaQueryDto } from './dto/list-fria.dto';

@Injectable()
export class FriaService {
  private readonly logger = new Logger(FriaService.name);

  async list(organizationId: string, query: ListFriaQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;

    const where: Prisma.FriaWhereInput = {
      organizationId,
      ...(query.aiSystemId ? { aiSystemId: query.aiSystemId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const [data, total] = await Promise.all([
      db.fria.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          aiSystem: { select: { id: true, name: true, riskCategory: true } },
          approvedBy: { select: { id: true, jobTitle: true, user: { select: { name: true, email: true } } } },
        },
      }),
      db.fria.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async findById(id: string, organizationId: string) {
    const fria = await db.fria.findFirst({
      where: { id, organizationId },
      include: {
        aiSystem: {
          select: {
            id: true,
            name: true,
            riskCategory: true,
            annexIiiCategory: true,
            purpose: true,
            description: true,
          },
        },
        approvedBy: {
          select: { id: true, jobTitle: true, user: { select: { name: true, email: true } } },
        },
      },
    });

    if (!fria) {
      throw new NotFoundException(
        `FRIA ${id} not found in organization ${organizationId}`,
      );
    }

    return fria;
  }

  async create(organizationId: string, dto: CreateFriaDto) {
    // Verify the AI system belongs to the org BEFORE the FK insert, so we
    // return a clean 404 instead of a Prisma FK violation.
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: dto.aiSystemId, organizationId },
      select: { id: true, name: true, riskCategory: true },
    });

    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${dto.aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const fria = await db.fria.create({
      data: {
        aiSystemId: dto.aiSystemId,
        organizationId,
        reasonForAssessment: dto.reasonForAssessment,
        status: FriaStatus.draft,
      },
    });

    this.logger.log(
      `Created FRIA ${fria.id} for AI system ${aiSystem.name} (${aiSystem.id}) — reason=${dto.reasonForAssessment}`,
    );

    return fria;
  }

  async updateSections(id: string, organizationId: string, dto: UpdateFriaDto) {
    const existing = await this.findById(id, organizationId);

    // Approved FRIAs are legal artefacts — block silent edits. Caller must
    // first transition back to needs_update / draft before editing further.
    if (existing.status === FriaStatus.approved) {
      throw new BadRequestException(
        'Cannot edit an approved FRIA. Transition to needs_update first.',
      );
    }
    if (existing.status === FriaStatus.archived) {
      throw new BadRequestException('Cannot edit an archived FRIA.');
    }

    return db.fria.update({
      where: { id },
      data: {
        ...(dto.systemDescription !== undefined && {
          systemDescription: dto.systemDescription as Prisma.InputJsonValue,
        }),
        ...(dto.affectedPersons !== undefined && {
          affectedPersons: dto.affectedPersons as Prisma.InputJsonValue,
        }),
        ...(dto.riskEvaluation !== undefined && {
          riskEvaluation: dto.riskEvaluation as Prisma.InputJsonValue,
        }),
        ...(dto.humanOversightMeasures !== undefined && {
          humanOversightMeasures: dto.humanOversightMeasures as Prisma.InputJsonValue,
        }),
        ...(dto.riskMitigation !== undefined && {
          riskMitigation: dto.riskMitigation as Prisma.InputJsonValue,
        }),
        ...(dto.nextReviewAt && { nextReviewAt: new Date(dto.nextReviewAt) }),
      },
    });
  }

  async generateDraft(id: string, organizationId: string) {
    const fria = await this.findById(id, organizationId);

    if (fria.status === FriaStatus.archived) {
      throw new BadRequestException('Cannot generate a draft for an archived FRIA.');
    }

    const handle = await tasks.trigger('fria-generator', {
      friaId: fria.id,
      aiSystemId: fria.aiSystemId,
      organizationId,
    });

    // Record the run so the UI can poll /run-status and resume the
    // "Generating..." badge after a page reload. fria-generator clears
    // both fields on completion (success + failure).
    await db.fria.update({
      where: { id: fria.id },
      data: {
        triggerRunId: handle.id,
        generationStartedAt: new Date(),
      },
    });

    this.logger.log(`Triggered fria-generator for ${fria.id} → run ${handle.id}`);

    return { runId: handle.id, friaId: fria.id };
  }

  async getRunStatus(id: string, organizationId: string) {
    const fria = await db.fria.findFirst({
      where: { id, organizationId },
      select: {
        id: true,
        triggerRunId: true,
        generationStartedAt: true,
        llmDraftedAt: true,
      },
    });

    if (!fria) {
      throw new NotFoundException(
        `FRIA ${id} not found in organization ${organizationId}`,
      );
    }

    // No in-flight run — return a synthetic "done" shape so the client
    // can render the same surface whether or not generation ever ran.
    if (!fria.triggerRunId) {
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: !!fria.llmDraftedAt,
        runId: null,
        startedAt: fria.generationStartedAt,
        error: null,
      };
    }

    try {
      const run = await runs.retrieve(fria.triggerRunId);
      return {
        isGenerating: !run.isCompleted,
        isCompleted: run.isCompleted,
        isSuccess: run.isCompleted && run.isSuccess,
        runId: fria.triggerRunId,
        startedAt: fria.generationStartedAt,
        error:
          run.isCompleted && !run.isSuccess
            ? run.error?.message ?? 'Generation failed'
            : null,
      };
    } catch (err) {
      // Trigger.dev SDK rejects on unknown runId or transient API
      // failures. Treat as "completed but unknown" so the UI stops
      // polling instead of spinning forever; user can hit Regenerate.
      this.logger.warn(
        `runs.retrieve failed for ${fria.triggerRunId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: !!fria.llmDraftedAt,
        runId: fria.triggerRunId,
        startedAt: fria.generationStartedAt,
        error: null,
      };
    }
  }

  async submitForReview(id: string, organizationId: string) {
    const fria = await this.findById(id, organizationId);

    if (fria.status !== FriaStatus.draft && fria.status !== FriaStatus.needs_update) {
      throw new BadRequestException(
        `Cannot submit a FRIA in status "${fria.status}" for review. Must be draft or needs_update.`,
      );
    }

    return db.fria.update({
      where: { id },
      data: { status: FriaStatus.in_review },
    });
  }

  async approve(id: string, organizationId: string, memberId: string | undefined) {
    if (!memberId) {
      throw new BadRequestException(
        'Approving a FRIA requires a session-authenticated member (API-key approval is not permitted).',
      );
    }

    const fria = await this.findById(id, organizationId);

    if (fria.status !== FriaStatus.in_review) {
      throw new BadRequestException(
        `Cannot approve a FRIA in status "${fria.status}". Must be in_review.`,
      );
    }

    return db.fria.update({
      where: { id },
      data: {
        status: FriaStatus.approved,
        approvedAt: new Date(),
        approvedById: memberId,
      },
    });
  }

  async markNeedsUpdate(id: string, organizationId: string) {
    const fria = await this.findById(id, organizationId);

    if (fria.status === FriaStatus.archived) {
      throw new BadRequestException('Cannot mark an archived FRIA as needing update.');
    }

    return db.fria.update({
      where: { id },
      data: { status: FriaStatus.needs_update },
    });
  }

  async archive(id: string, organizationId: string) {
    await this.findById(id, organizationId);

    return db.fria.update({
      where: { id },
      data: { status: FriaStatus.archived, archivedAt: new Date() },
    });
  }

  async exportPdf(
    id: string,
    organizationId: string,
  ): Promise<{ filename: string; bytes: Buffer }> {
    const fria = await this.findById(id, organizationId);
    const organization = await db.organization.findFirst({
      where: { id: organizationId },
      select: { name: true },
    });

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 22;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    const sectionHeading = (label: string, article: string) => {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(0, 0, 0);
      doc.text(label, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(120, 120, 120);
      doc.text(article, pageWidth - margin, y, { align: 'right' });
      y += 3;
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.4);
      doc.line(margin, y, margin + contentWidth, y);
      y += 8;
    };

    const wrappedText = (
      text: string,
      indent = 0,
      lineHeight = 5,
      size = 10,
    ) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(size);
      doc.setTextColor(40, 40, 40);
      const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
      for (const line of lines) {
        ensureSpace(lineHeight + 1);
        doc.text(line, margin + indent, y);
        y += lineHeight;
      }
    };

    const labelValue = (label: string, value: string | null | undefined) => {
      if (!value) return;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(40, 40, 40);
      ensureSpace(6);
      doc.text(`${label}: `, margin, y);
      const labelWidth = doc.getTextWidth(`${label}: `);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(60, 60, 60);
      const lines = doc.splitTextToSize(
        value,
        contentWidth - labelWidth,
      ) as string[];
      doc.text(lines[0], margin + labelWidth, y);
      y += 5;
      for (let i = 1; i < lines.length; i++) {
        ensureSpace(5);
        doc.text(lines[i], margin + labelWidth, y);
        y += 5;
      }
      y += 1;
    };

    // Cover header
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text('EU AI Act — Article 27', margin, y);
    y += 10;

    doc.setFontSize(22);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text('Fundamental Rights Impact Assessment', margin, y);
    y += 9;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(14);
    doc.setTextColor(70, 70, 70);
    doc.text(fria.aiSystem.name, margin, y);
    y += 12;

    // Metadata block
    labelValue('Organization', organization?.name ?? '—');
    labelValue('AI System', fria.aiSystem.name);
    labelValue(
      'Risk classification',
      fria.aiSystem.riskCategory?.replace(/_/g, ' ') ?? '—',
    );
    labelValue(
      'Annex III category',
      fria.aiSystem.annexIiiCategory?.replace(/_/g, ' ') ?? '—',
    );
    labelValue(
      'Reason for assessment',
      fria.reasonForAssessment.replace(/_/g, ' '),
    );
    labelValue('Status', fria.status.replace(/_/g, ' '));
    labelValue(
      'Approved',
      fria.approvedAt
        ? `${fria.approvedAt.toISOString().split('T')[0]}${
            fria.approvedBy?.user?.name
              ? ` — ${fria.approvedBy.user.name}${fria.approvedBy.jobTitle ? `, ${fria.approvedBy.jobTitle}` : ''}`
              : ''
          }`
        : null,
    );
    labelValue(
      'Generated',
      new Date().toISOString().replace('T', ' ').split('.')[0] + ' UTC',
    );

    // 27(1)(a) — System Description
    y += 6;
    sectionHeading('System Description', 'Art. 27(1)(a)');
    if (fria.systemDescription) {
      const sd = fria.systemDescription as Record<string, any>;
      labelValue('Processes', sd.processes);
      labelValue('Intended purpose', sd.intendedPurpose);
      labelValue('Frequency of use', sd.frequencyOfUse);
      labelValue('Duration of use', sd.durationOfUse);
      labelValue('Deployment context', sd.deploymentContext);
    } else {
      wrappedText('[Not yet populated]');
    }

    // 27(1)(b) — Affected Persons
    y += 4;
    sectionHeading('Affected Natural Persons', 'Art. 27(1)(b)');
    if (fria.affectedPersons) {
      const ap = fria.affectedPersons as Record<string, any>;
      labelValue(
        'Categories',
        Array.isArray(ap.categories) ? ap.categories.join(', ') : null,
      );
      labelValue('Estimated scale', ap.estimatedScale);
      labelValue(
        'Geographic scope',
        Array.isArray(ap.geographicScope) ? ap.geographicScope.join(', ') : null,
      );
      const vp = ap.vulnerablePopulations as Record<string, any> | undefined;
      if (vp) {
        const flags = Object.entries(vp)
          .filter(([k, v]) => k !== 'other' && v === true)
          .map(([k]) => k.replace(/([A-Z])/g, ' $1').toLowerCase().trim());
        if (Array.isArray(vp.other)) flags.push(...vp.other);
        if (flags.length) labelValue('Vulnerable populations', flags.join(', '));
      }
    } else {
      wrappedText('[Not yet populated]');
    }

    // 27(1)(c) — Risk Evaluation per Charter Right
    y += 4;
    sectionHeading('Risk Evaluation per EU Charter Right', 'Art. 27(1)(c)');
    if (Array.isArray(fria.riskEvaluation) && fria.riskEvaluation.length > 0) {
      for (const r of fria.riskEvaluation as Array<Record<string, any>>) {
        ensureSpace(10);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        doc.text(`• ${r.euCharterArticle ?? '—'}`, margin, y);
        y += 5;
        wrappedText(r.riskDescription ?? '', 5);
        const meta = [
          r.likelihood ? `likelihood: ${r.likelihood}` : null,
          r.severity ? `severity: ${r.severity}` : null,
          r.reversibility ? `reversibility: ${r.reversibility}` : null,
          r.scale ? `scale: ${r.scale}` : null,
        ]
          .filter(Boolean)
          .join(' | ');
        if (meta) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(9);
          doc.setTextColor(110, 110, 110);
          ensureSpace(5);
          doc.text(meta, margin + 5, y);
          y += 5;
        }
        if (Array.isArray(r.affectedSubgroups) && r.affectedSubgroups.length) {
          wrappedText(
            `Affected subgroups: ${r.affectedSubgroups.join(', ')}`,
            5,
            5,
            9,
          );
        }
        y += 2;
      }
    } else {
      wrappedText('[Not yet populated]');
    }

    // 27(1)(d) — Human Oversight Measures
    y += 4;
    sectionHeading('Human Oversight Measures', 'Art. 27(1)(d)');
    if (fria.humanOversightMeasures) {
      const ho = fria.humanOversightMeasures as Record<string, any>;
      labelValue('Override mechanism', ho.overrideMechanism);
      labelValue('Overseer competence', ho.overseerCompetence);
      labelValue('Overseer authority', ho.overseerAuthority);
      labelValue('Monitoring frequency', ho.monitoringFrequency);
      labelValue('Deactivation procedure', ho.deactivationProcedure);
      labelValue('Complaint channel', ho.complaintChannel);
    } else {
      wrappedText('[Not yet populated]');
    }

    // 27(1)(d) — Risk Mitigation
    y += 4;
    sectionHeading('Risk Mitigation Measures', 'Art. 27(1)(d)');
    if (fria.riskMitigation) {
      const rm = fria.riskMitigation as Record<string, any>;
      const bulletList = (label: string, items: any) => {
        if (!Array.isArray(items) || items.length === 0) return;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(40, 40, 40);
        ensureSpace(6);
        doc.text(label, margin, y);
        y += 5;
        for (const item of items) {
          wrappedText(`• ${String(item)}`, 5);
        }
        y += 1;
      };
      bulletList('Bias testing thresholds', rm.biasTestingThresholds);
      bulletList('Technical safeguards', rm.technicalSafeguards);
      bulletList('Organizational safeguards', rm.organizationalSafeguards);
      bulletList('Redress mechanisms', rm.redressMechanisms);
    } else {
      wrappedText('[Not yet populated]');
    }

    // Citations (from llmDraft if available)
    const draft = fria.llmDraft as Record<string, any> | null;
    if (Array.isArray(draft?.citations) && draft.citations.length > 0) {
      y += 4;
      sectionHeading('Citations', 'EU AI Act & EU Charter');
      for (const c of draft.citations as Array<Record<string, any>>) {
        wrappedText(`• ${c.article ?? '—'}: ${c.relevance ?? ''}`, 0, 5, 9);
      }
    }

    // Signature block
    ensureSpace(40);
    y += 10;
    doc.setDrawColor(150, 150, 150);
    doc.setLineWidth(0.3);
    doc.line(margin, y, margin + 70, y);
    doc.line(margin + 95, y, margin + 95 + 70, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    doc.text('Approver signature', margin, y);
    doc.text('Date', margin + 95, y);

    // Footer page numbers
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(150, 150, 150);
      doc.text(
        `FRIA ${fria.id} — Page ${i} of ${totalPages}`,
        pageWidth - margin,
        pageHeight - 8,
        { align: 'right' },
      );
      doc.text(
        'AI-drafted scaffold; legal review required before approval.',
        margin,
        pageHeight - 8,
      );
    }

    const arrayBuffer = doc.output('arraybuffer');
    const bytes = Buffer.from(arrayBuffer);

    const datePart = new Date().toISOString().split('T')[0];
    const safeName = fria.aiSystem.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const filename = `FRIA_${safeName}_${datePart}.pdf`;

    return { filename, bytes };
  }
}
