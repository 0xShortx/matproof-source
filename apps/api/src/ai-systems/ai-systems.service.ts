import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { db, SignatureEntityType } from '@matproof/db';
import type { AiRiskCategory, AiAnnexIiiCategory } from '@matproof/db';
import { runs, tasks } from '@trigger.dev/sdk/v3';
import { jsPDF } from 'jspdf';
import { AttachmentsService } from '../attachments/attachments.service';
import { SignaturesService } from '../signatures/signatures.service';
import { UploadAttachmentDto } from '../attachments/upload-attachment.dto';
import { CreateAiSystemDto } from './dto/create-ai-system.dto';
import { UpdateAiSystemDto } from './dto/update-ai-system.dto';
import { ClassifyAiSystemDto } from './dto/classify-ai-system.dto';
import { UpdateAssessmentStepDto } from './dto/update-assessment-step.dto';
import { GenerateDeclarationDto } from './dto/generate-declaration.dto';
import { UploadSignedDeclarationDto } from './dto/upload-signed-declaration.dto';
import { FOUNDATION_MODELS, matchFoundationModel } from './data/foundation-models';
import type { FoundationModelProfile } from './data/foundation-models';
import { ChangeLedgerService } from './change-ledger.service';

@Injectable()
export class AiSystemsService {
  private readonly logger = new Logger(AiSystemsService.name);

  constructor(
    private readonly attachmentsService: AttachmentsService,
    private readonly signaturesService: SignaturesService,
    private readonly changeLedger: ChangeLedgerService,
  ) {}

  async findAllByOrganization(organizationId: string) {
    try {
      const systems = await db.aiSystem.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              risks: true,
              incidents: true,
              conformityAssessments: true,
            },
          },
        },
      });

      this.logger.log(
        `Retrieved ${systems.length} AI systems for organization ${organizationId}`,
      );
      return systems;
    } catch (error) {
      this.logger.error(
        `Failed to retrieve AI systems for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async findById(id: string, organizationId: string) {
    try {
      const system = await db.aiSystem.findFirst({
        where: { id, organizationId },
        include: {
          conformityAssessments: {
            orderBy: { createdAt: 'desc' },
          },
          risks: {
            select: { id: true, title: true, status: true, category: true },
          },
          incidents: {
            select: { id: true, title: true, status: true, severity: true },
          },
        },
      });

      if (!system) {
        throw new NotFoundException(
          `AI System with ID ${id} not found in organization ${organizationId}`,
        );
      }

      this.logger.log(`Retrieved AI system: ${system.name} (${id})`);
      return system;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to retrieve AI system ${id}:`, error);
      throw error;
    }
  }

  async create(organizationId: string, dto: CreateAiSystemDto, changedById?: string | null) {
    try {
      const system = await db.aiSystem.create({
        data: {
          ...dto,
          organizationId,
          deployedAt: dto.deployedAt ? new Date(dto.deployedAt) : undefined,
        },
      });

      this.logger.log(
        `Created AI system: ${system.name} (${system.id}) for organization ${organizationId}`,
      );

      // Opens the Art. 111 lifecycle record: everything after this point is
      // measured against the design as first registered.
      await this.changeLedger.record({
        aiSystemId: system.id,
        organizationId,
        changeType: 'created',
        before: null,
        after: this.changeLedger.snapshotFromAiSystem(system),
        changedById,
      });

      // Fire-and-forget: auto-classify using AI
      tasks.trigger('ai-system-auto-classify', {
        aiSystemId: system.id,
        organizationId,
        name: system.name,
        description: system.description ?? '',
        purpose: system.purpose ?? null,
        providerType: system.providerType ?? null,
      }).catch((err) => this.logger.warn('AI classification trigger failed', err));

      return system;
    } catch (error) {
      this.logger.error(
        `Failed to create AI system for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async updateById(
    id: string,
    organizationId: string,
    dto: UpdateAiSystemDto,
    changedById?: string | null,
  ) {
    try {
      const existing = await this.findById(id, organizationId);

      const data: any = { ...dto };
      const dateFields = ['deployedAt', 'lastAssessedAt'];
      for (const field of dateFields) {
        if (data[field]) {
          data[field] = new Date(data[field]);
        }
      }

      const updated = await db.aiSystem.update({
        where: { id },
        data,
      });

      // Assess the edit against Art. 3(23) / 43(4) before returning, so a
      // substantial modification flags the technical file in the same request
      // that caused it.
      await this.changeLedger.record({
        aiSystemId: id,
        organizationId,
        changeType: 'updated',
        before: this.changeLedger.snapshotFromAiSystem(existing),
        after: this.changeLedger.snapshotFromAiSystem(updated),
        changedById,
      });

      this.logger.log(`Updated AI system: ${updated.name} (${id})`);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update AI system ${id}:`, error);
      throw error;
    }
  }

  async deleteById(id: string, organizationId: string, changedById?: string | null) {
    try {
      const existing = await this.findById(id, organizationId);

      // Recorded BEFORE the delete so the entry exists to be written. The FK is
      // ON DELETE SET NULL, so the row survives with its `before` snapshot and
      // organizationId intact — an authority can still be shown the history of
      // a system that was withdrawn.
      await this.changeLedger.record({
        aiSystemId: id,
        organizationId,
        changeType: 'deleted',
        before: this.changeLedger.snapshotFromAiSystem(existing),
        after: null,
        changedById,
      });

      await db.aiSystem.delete({ where: { id } });

      this.logger.log(`Deleted AI system: ${existing.name} (${id})`);
      return {
        message: 'AI system deleted successfully',
        deletedAiSystem: { id: existing.id, name: existing.name },
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to delete AI system ${id}:`, error);
      throw error;
    }
  }

  async getStats(organizationId: string) {
    try {
      const [byRiskCategory, byStatus, byConformityStatus, total] = await Promise.all([
        db.aiSystem.groupBy({
          by: ['riskCategory'],
          where: { organizationId },
          _count: { riskCategory: true },
        }),
        db.aiSystem.groupBy({
          by: ['status'],
          where: { organizationId },
          _count: { status: true },
        }),
        db.aiSystem.groupBy({
          by: ['conformityStatus'],
          where: { organizationId },
          _count: { conformityStatus: true },
        }),
        db.aiSystem.count({ where: { organizationId } }),
      ]);

      return {
        total,
        byRiskCategory: byRiskCategory.reduce(
          (acc: Record<string, number>, item: any) => ({
            ...acc,
            [item.riskCategory]: item._count.riskCategory,
          }),
          {},
        ),
        byStatus: byStatus.reduce(
          (acc: Record<string, number>, item: any) => ({
            ...acc,
            [item.status]: item._count.status,
          }),
          {},
        ),
        byConformityStatus: byConformityStatus.reduce(
          (acc: Record<string, number>, item: any) => ({
            ...acc,
            [item.conformityStatus]: item._count.conformityStatus,
          }),
          {},
        ),
      };
    } catch (error) {
      this.logger.error(
        `Failed to get AI system stats for organization ${organizationId}:`,
        error,
      );
      throw error;
    }
  }

  async classify(
    id: string,
    organizationId: string,
    dto: ClassifyAiSystemDto,
    changedById?: string | null,
  ) {
    try {
      await this.findById(id, organizationId);

      let riskCategory: AiRiskCategory;
      let annexIiiCategory: AiAnnexIiiCategory | null = null;

      // Art. 5 - Prohibited practices
      if (dto.isProhibited) {
        riskCategory = 'prohibited';
      }
      // Art. 6 - High-risk: safety component or Annex III
      else if (dto.isSafetyComponent || dto.isAnnexIii) {
        riskCategory = 'high_risk';
        if (dto.isAnnexIii && dto.annexIiiCategory) {
          annexIiiCategory = dto.annexIiiCategory;
        }
      }
      // Art. 50 - Limited risk: interacts with persons or generates content
      else if (dto.interactsWithPersons || dto.generatesContent) {
        riskCategory = 'limited_risk';
      }
      // Minimal risk
      else {
        riskCategory = 'minimal_risk';
      }

      // P4: Detect GPAI model from foundation model profile
      const system = await this.findById(id, organizationId);
      const modelProfile = matchFoundationModel(system.provider, system.name);
      // NULL when the model is not in our catalog — "we do not know", not "no".
      // Recording false here asserted that a system built on an unrecognised
      // model carries no Art. 51-55 obligations, which is a claim we have no
      // basis for and which silently removed those duties from the customer's
      // compliance picture.
      const isGpaiModel = modelProfile?.gpaiClassification?.isGpai ?? null;
      const gpaiHasSystemicRisk =
        modelProfile?.gpaiClassification?.hasSystemicRisk ?? null;

      const updated = await db.aiSystem.update({
        where: { id },
        data: {
          riskCategory,
          annexIiiCategory,
          lastAssessedAt: new Date(),
          // High-risk systems need conformity assessment
          conformityStatus: riskCategory === 'high_risk' ? 'not_started' : 'exempt',
          // P4: GPAI fields
          isGpaiModel,
          gpaiHasSystemicRisk,
          gpaiEstimatedFlops: modelProfile?.gpaiClassification?.estimatedFlops ?? null,
          // P5: Enable post-market monitoring for high-risk and active systems
          postMarketMonitoringEnabled: riskCategory === 'high_risk',
          nextMonitoringReviewAt: riskCategory === 'high_risk'
            ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) // 90 days from now
            : null,
        },
      });

      // A (re)classification moves risk category, Annex III category and GPAI
      // status in one write — the fields most likely to constitute a
      // substantial modification. `system` was read before the update above.
      await this.changeLedger.record({
        aiSystemId: id,
        organizationId,
        changeType: 'classification_changed',
        before: this.changeLedger.snapshotFromAiSystem(system),
        after: this.changeLedger.snapshotFromAiSystem(updated),
        changedById,
      });

      // Auto-create conformity assessment for high-risk systems, then
      // fire the AI-powered conformity-checklist task. The runId is
      // persisted onto the new assessment so the UI can render a
      // "Generating..." badge that resolves on task completion. Mirror
      // of the FRIA generate-draft pattern shipped in PR #177.
      let createdAssessmentId: string | null = null;
      if (riskCategory === 'high_risk') {
        const assessment = await db.aiConformityAssessment.create({
          data: {
            aiSystemId: id,
            organizationId,
            assessmentType: dto.isSafetyComponent ? 'third_party' : 'internal',
            steps: JSON.stringify(this.getHighRiskComplianceSteps()),
          },
        });
        createdAssessmentId = assessment.id;
      }

      // Trigger AI-powered conformity checklist with GPAI context.
      // For high-risk systems we also persist the runId on the
      // assessment row. For GPAI-only paths (no high_risk → no
      // assessment row) we still fire the task but skip the runId
      // persistence — there's no row to attach it to.
      if (riskCategory === 'high_risk' || isGpaiModel) {
        try {
          const handle = await tasks.trigger(
            'ai-system-conformity-checklist',
            {
              aiSystemId: id,
              organizationId,
              riskCategory,
              annexIiiCategory: annexIiiCategory ?? null,
              systemName: system.name,
              systemDescription: system.description ?? '',
              isGpaiModel,
              gpaiHasSystemicRisk,
            },
          );
          if (createdAssessmentId) {
            await db.aiConformityAssessment.update({
              where: { id: createdAssessmentId },
              data: {
                triggerRunId: handle.id,
                generationStartedAt: new Date(),
              },
            });
          }
        } catch (err) {
          this.logger.warn('Conformity checklist trigger failed', err);
        }
      }

      // P3: Auto-create risks based on foundation model profile and risk classification
      await this.autoCreateRisksForClassification(id, organizationId, riskCategory, updated.name, updated.provider);

      this.logger.log(
        `Classified AI system ${id} as ${riskCategory}${annexIiiCategory ? ` (Annex III: ${annexIiiCategory})` : ''}`,
      );

      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to classify AI system ${id}:`, error);
      throw error;
    }
  }

  async getChecklistRunStatus(aiSystemId: string, organizationId: string) {
    const assessment = await db.aiConformityAssessment.findFirst({
      where: { aiSystemId, organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        triggerRunId: true,
        generationStartedAt: true,
        steps: true,
      },
    });

    if (!assessment) {
      throw new NotFoundException(
        `No conformity assessment found for AI System ${aiSystemId} in organization ${organizationId}`,
      );
    }

    const stepsRaw = assessment.steps as unknown;
    const stepsParsed =
      typeof stepsRaw === 'string'
        ? (() => {
            try {
              return JSON.parse(stepsRaw);
            } catch {
              return [];
            }
          })()
        : stepsRaw;
    const hasSteps = Array.isArray(stepsParsed) && stepsParsed.length > 0;

    if (!assessment.triggerRunId) {
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: hasSteps,
        runId: null,
        startedAt: assessment.generationStartedAt,
        error: null,
      };
    }

    try {
      const run = await runs.retrieve(assessment.triggerRunId);
      return {
        isGenerating: !run.isCompleted,
        isCompleted: run.isCompleted,
        isSuccess: run.isCompleted && run.isSuccess,
        runId: assessment.triggerRunId,
        startedAt: assessment.generationStartedAt,
        error:
          run.isCompleted && !run.isSuccess
            ? run.error?.message ?? 'Generation failed'
            : null,
      };
    } catch (err) {
      // Mirror FriaService.getRunStatus: stale runId or transient
      // Trigger.dev API failure should NOT spin the UI forever.
      this.logger.warn(
        `runs.retrieve failed for ${assessment.triggerRunId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: hasSteps,
        runId: assessment.triggerRunId,
        startedAt: assessment.generationStartedAt,
        error: null,
      };
    }
  }

  async getComplianceStatus(id: string, organizationId: string) {
    try {
      const system = await this.findById(id, organizationId);

      const checklist = [
        {
          id: 'risk_classification',
          title: 'Risk Classification',
          description: 'Classify the AI system according to Art. 6 / Annex III',
          completed: system.riskCategory !== 'not_classified',
        },
        {
          id: 'technical_documentation',
          title: 'Technical Documentation',
          description: 'Prepare technical documentation per Art. 11',
          completed: system.technicalDocStatus === 'complete',
        },
        {
          id: 'human_oversight',
          title: 'Human Oversight',
          description: 'Define human oversight measures per Art. 14',
          completed: system.humanOversightType !== null,
        },
        {
          id: 'transparency',
          title: 'Transparency Obligations',
          description: 'Meet transparency requirements per Art. 50',
          completed: system.transparencyObligationMet,
        },
        {
          id: 'eu_database',
          title: 'EU Database Registration',
          description: 'Register high-risk AI system in EU database per Art. 71',
          completed: system.euDatabaseRegistered,
          applicableOnly: ['high_risk'],
        },
        {
          id: 'conformity_assessment',
          title: 'Conformity Assessment',
          description: 'Complete conformity assessment per Art. 43',
          completed: system.conformityStatus === 'compliant',
          applicableOnly: ['high_risk'],
        },
      ];

      // Filter to applicable items
      const applicable = checklist.filter(
        (item) =>
          !item.applicableOnly ||
          item.applicableOnly.includes(system.riskCategory),
      );

      const completedCount = applicable.filter((i) => i.completed).length;

      return {
        system: { id: system.id, name: system.name, riskCategory: system.riskCategory },
        checklist: applicable,
        progress: {
          completed: completedCount,
          total: applicable.length,
          percentage: applicable.length > 0 ? Math.round((completedCount / applicable.length) * 100) : 0,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to get compliance status for AI system ${id}:`, error);
      throw error;
    }
  }

  async updateAssessmentStep(
    aiSystemId: string,
    assessmentId: string,
    stepId: string,
    organizationId: string,
    dto: UpdateAssessmentStepDto,
  ) {
    try {
      await this.findById(aiSystemId, organizationId);

      const assessment = await db.aiConformityAssessment.findFirst({
        where: { id: assessmentId, aiSystemId, organizationId },
      });

      if (!assessment) {
        throw new NotFoundException(
          `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
        );
      }

      const steps = (typeof assessment.steps === 'string'
        ? JSON.parse(assessment.steps)
        : assessment.steps) as any[];

      const stepIndex = steps.findIndex((s: any) => s.id === stepId);
      if (stepIndex === -1) {
        throw new NotFoundException(`Step ${stepId} not found in assessment ${assessmentId}`);
      }

      // Patch semantics: only overwrite fields the caller actually sent.
      // Notes-only PATCHes (from the AiConformitySteps notes textarea)
      // must NOT clobber `completed` back to undefined / false.
      steps[stepIndex] = {
        ...steps[stepIndex],
        ...(dto.completed !== undefined && {
          completed: dto.completed,
          completedAt: dto.completed ? new Date().toISOString() : null,
        }),
        ...(dto.evidenceS3Key !== undefined && { evidenceS3Key: dto.evidenceS3Key }),
        ...(dto.notes !== undefined && { notes: dto.notes }),
      };

      const allCompleted = steps.every((s: any) => s.completed);
      const anyCompleted = steps.some((s: any) => s.completed);

      const updated = await db.aiConformityAssessment.update({
        where: { id: assessmentId },
        data: {
          steps: JSON.stringify(steps),
          status: allCompleted ? 'passed' : anyCompleted ? 'in_progress' : 'not_started',
          startedAt: anyCompleted ? assessment.startedAt || new Date() : assessment.startedAt,
          completedAt: allCompleted ? new Date() : null,
        },
      });

      if (allCompleted) {
        await db.aiSystem.update({
          where: { id: aiSystemId },
          data: { conformityStatus: 'compliant' },
        });
      } else if (anyCompleted) {
        await db.aiSystem.update({
          where: { id: aiSystemId },
          data: { conformityStatus: 'in_progress' },
        });
      }

      this.logger.log(
        `Updated step ${stepId} in assessment ${assessmentId} - completed: ${dto.completed}`,
      );
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update assessment step ${stepId}:`, error);
      throw error;
    }
  }

  async generateTechnicalDoc(
    aiSystemId: string,
    assessmentId: string,
    organizationId: string,
  ) {
    try {
      const system = await this.findById(aiSystemId, organizationId);

      const assessment = await db.aiConformityAssessment.findFirst({
        where: { id: assessmentId, aiSystemId, organizationId },
      });

      if (!assessment) {
        throw new NotFoundException(
          `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
        );
      }

      const steps = (typeof assessment.steps === 'string'
        ? JSON.parse(assessment.steps)
        : assessment.steps) as any[];

      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 25;
      const contentWidth = pageWidth - margin * 2;
      let y = 30;

      // Title page
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text('EU AI Act - Article 11', margin, y);
      y += 15;

      doc.setFontSize(22);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('Technical Documentation', margin, y);
      y += 12;

      doc.setFontSize(16);
      doc.setTextColor(60, 60, 60);
      doc.setFont('helvetica', 'normal');
      doc.text(system.name, margin, y);
      y += 20;

      doc.setFontSize(10);
      doc.setTextColor(80, 80, 80);
      const metaLines = [
        `Provider: ${system.provider || 'Not specified'}`,
        `Provider Type: ${(system.providerType || '').replace(/_/g, ' ')}`,
        `Purpose: ${system.purpose || 'Not specified'}`,
        `Version: ${system.version || 'Not specified'}`,
        `Risk Category: ${(system.riskCategory || '').replace(/_/g, ' ')}`,
        `Conformity Status: ${(system.conformityStatus || '').replace(/_/g, ' ')}`,
        `Generated: ${new Date().toISOString().split('T')[0]}`,
      ];
      for (const line of metaLines) {
        doc.text(line, margin, y);
        y += 6;
      }

      // Classification details
      y += 10;
      if (system.annexIiiCategory) {
        doc.text(
          `Annex III Category: ${system.annexIiiCategory.replace(/_/g, ' ')}`,
          margin,
          y,
        );
        y += 6;
      }

      // Conformity steps
      doc.addPage();
      y = margin;
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('Conformity Assessment Steps', margin, y);
      y += 4;
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.5);
      doc.line(margin, y, margin + contentWidth, y);
      y += 10;

      doc.setFontSize(10);
      for (const step of steps) {
        if (y > 260) {
          doc.addPage();
          y = margin;
        }
        const status = step.completed ? '[COMPLETE]' : '[PENDING]';
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(step.completed ? 0 : 150, step.completed ? 100 : 150, step.completed ? 0 : 150);
        doc.text(`${status} ${step.title}`, margin, y);
        y += 6;

        if (step.completedAt) {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 100, 100);
          doc.text(`Completed: ${new Date(step.completedAt).toLocaleDateString()}`, margin + 5, y);
          y += 6;
        }
        if (step.notes) {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(60, 60, 60);
          const noteLines: string[] = doc.splitTextToSize(`Notes: ${step.notes}`, contentWidth - 10) as string[];
          for (const nl of noteLines) {
            doc.text(nl, margin + 5, y);
            y += 5;
          }
        }
        y += 4;
      }

      // Linked risks
      if (system.risks && system.risks.length > 0) {
        if (y > 230) {
          doc.addPage();
          y = margin;
        }
        y += 6;
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'bold');
        doc.text('Linked Risks', margin, y);
        y += 4;
        doc.setDrawColor(60, 60, 60);
        doc.line(margin, y, margin + contentWidth, y);
        y += 10;

        doc.setFontSize(10);
        for (const risk of system.risks) {
          if (y > 270) {
            doc.addPage();
            y = margin;
          }
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(0, 0, 0);
          doc.text(`- ${risk.title}`, margin, y);
          y += 6;
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 100, 100);
          doc.text(`Status: ${risk.status} | Category: ${risk.category || 'N/A'}`, margin + 5, y);
          y += 8;
        }
      }

      // Page numbers
      const totalPages = doc.internal.pages.length - 1;
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Page ${i} of ${totalPages}`,
          pageWidth - margin - 30,
          doc.internal.pageSize.getHeight() - 10,
        );
      }

      // Render the PDF and actually upload it to S3 (previously the S3 key was
      // set but no object was stored).
      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
      const s3Key = await this.attachmentsService.uploadToS3(
        pdfBuffer,
        `tech-doc-${assessmentId}.pdf`,
        'application/pdf',
        organizationId,
        'ai_technical_doc',
        assessmentId,
      );

      const updated = await db.aiConformityAssessment.update({
        where: { id: assessmentId },
        data: { technicalDocS3Key: s3Key },
      });

      await db.aiSystem.update({
        where: { id: aiSystemId },
        data: { technicalDocStatus: 'complete' },
      });

      this.logger.log(
        `Generated technical documentation for assessment ${assessmentId} -> ${s3Key}`,
      );
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to generate technical doc for assessment ${assessmentId}:`, error);
      throw error;
    }
  }

  async generateDeclaration(
    aiSystemId: string,
    assessmentId: string,
    organizationId: string,
    dto: GenerateDeclarationDto,
    memberId?: string,
  ) {
    try {
      const system = await this.findById(aiSystemId, organizationId);

      const assessment = await db.aiConformityAssessment.findFirst({
        where: { id: assessmentId, aiSystemId, organizationId },
      });

      if (!assessment) {
        throw new NotFoundException(
          `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
        );
      }

      // Art. 47: a Declaration of Conformity is only valid once a real
      // conformity assessment (Art. 43-49) has been completed. Mirror the
      // gate that updateCeMarking already enforces.
      if (assessment.status !== 'passed') {
        throw new BadRequestException(
          'The conformity assessment must be passed before the EU Declaration of Conformity can be generated.',
        );
      }

      const org = await db.organization.findFirst({
        where: { id: organizationId },
        select: { name: true },
      });

      // Annex V fields: an explicit DTO value wins, otherwise fall back to the
      // value stored on the AI system / assessment. Resolved values are written
      // back below so the declaration can be completed from the one form.
      const systemReference = dto.systemReference ?? system.systemReference ?? null;
      const providerAddress = dto.providerAddress ?? system.providerAddress ?? null;
      const authorisedRepName =
        dto.authorisedRepName ?? system.authorisedRepName ?? null;
      const authorisedRepAddress =
        dto.authorisedRepAddress ?? system.authorisedRepAddress ?? null;
      const processesPersonalData =
        dto.processesPersonalData ?? system.processesPersonalData ?? false;
      const placeOfIssue = dto.place ?? assessment.placeOfIssue ?? null;

      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 25;
      const contentWidth = pageWidth - margin * 2;
      let y = 40;

      const pageHeight = doc.internal.pageSize.getHeight();
      const lineH = 6;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageHeight - 20) {
          doc.addPage();
          y = margin + 10;
        }
      };

      // Annex V numbered section header
      const section = (n: number, title: string) => {
        ensureSpace(20);
        y += 6;
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(`${n}. ${title}`, margin, y);
        y += 3;
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.3);
        doc.line(margin, y, margin + contentWidth, y);
        y += 7;
      };

      const body = (text: string, indent = 0) => {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
        for (const line of lines) {
          ensureSpace(lineH);
          doc.text(line, margin + indent, y);
          y += lineH;
        }
      };

      // Header — EU Declaration of Conformity, Art. 47 & Annex V
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(
        'Art. 47 and Annex V - Regulation (EU) 2024/1689 (EU AI Act)',
        margin,
        y,
      );
      y += 13;
      doc.setFontSize(20);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('EU Declaration of Conformity', margin, y);
      y += 8;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text(`No.: ${assessmentId}`, margin, y);
      y += 4;

      // 1. AI system (name, type, traceable reference)
      section(1, 'AI system');
      body(
        `Name / type: ${system.name}${
          system.version ? ` (version ${system.version})` : ''
        }`,
      );
      if (systemReference) body(`Unique reference: ${systemReference}`);

      // 2. Provider (and authorised representative, if any)
      section(2, 'Provider');
      body(system.provider || org?.name || 'Not specified');
      if (providerAddress) body(providerAddress);
      if (authorisedRepName) {
        body(`Authorised representative: ${authorisedRepName}`);
        if (authorisedRepAddress) body(authorisedRepAddress);
      }

      // 3. Sole responsibility
      section(3, 'Responsibility');
      body(
        'This EU declaration of conformity is issued under the sole responsibility of the provider.',
      );

      // 4. Object of the declaration
      section(4, 'Object of the declaration');
      body(`${system.name}${systemReference ? ` - ${systemReference}` : ''}`);
      if (system.description) body(`Description: ${system.description}`);
      if (system.purpose) body(`Intended purpose: ${system.purpose}`);

      // 5. Conformity statement (+ GDPR where personal data is processed)
      section(5, 'Conformity');
      body(
        'The object of the declaration described above is in conformity with the relevant Union harmonisation legislation: Regulation (EU) 2024/1689 (Artificial Intelligence Act).',
      );
      if (processesPersonalData) {
        body(
          'Where this AI system processes personal data, it is operated in conformity with Regulation (EU) 2016/679 (GDPR) and, as applicable, Regulation (EU) 2018/1725 and Directive (EU) 2016/680.',
        );
      }

      // 6. Harmonised standards and common specifications
      section(6, 'Harmonised standards and common specifications applied');
      if (dto.standardsApplied.length > 0) {
        for (const standard of dto.standardsApplied) body(`- ${standard}`, 5);
      } else {
        body('None declared.');
      }

      // 7. Notified body (where applicable)
      section(7, 'Notified body');
      if (
        assessment.notifiedBodyName ||
        assessment.notifiedBodyId ||
        assessment.certificateNumber
      ) {
        if (assessment.notifiedBodyName)
          body(`Name: ${assessment.notifiedBodyName}`);
        if (assessment.notifiedBodyId)
          body(`Identification number: ${assessment.notifiedBodyId}`);
        body(
          `Conformity assessment procedure: ${
            assessment.assessmentType === 'internal'
              ? 'Internal control (Annex VI)'
              : 'Assessment involving a notified body (Annex VII)'
          }`,
        );
        if (assessment.certificateNumber)
          body(`Certificate: ${assessment.certificateNumber}`);
      } else {
        body(
          'Not applicable - conformity assessment based on internal control (Annex VI).',
        );
      }

      // 8. Signature
      section(8, 'Signed for and on behalf of the provider');
      body(`Place: ${placeOfIssue || '____________________'}`);
      body(`Date: ${new Date().toISOString().split('T')[0]}`);
      body(`Name: ${dto.signatory}`);
      body(`Function: ${dto.signatoryRole}`);
      y += 8;
      body('Signature: ____________________');

      // Page numbers
      const totalPages = doc.internal.pages.length - 1;
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Page ${i} of ${totalPages}`,
          pageWidth - margin - 30,
          doc.internal.pageSize.getHeight() - 10,
        );
      }

      const generatedAt = new Date();

      // Render the PDF, hash it, and actually upload it to S3 (previously the
      // S3 key was set but no object was stored).
      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
      const pdfSha256 = createHash('sha256').update(pdfBuffer).digest('hex');
      const s3Key = await this.attachmentsService.uploadToS3(
        pdfBuffer,
        `declaration-${assessmentId}.pdf`,
        'application/pdf',
        organizationId,
        'ai_declaration',
        assessmentId,
      );

      // Persist the resolved Annex V fields back so future generations and the
      // form prefill from the stored values. Resolved values default to the
      // existing stored values, so this never nulls out data.
      await db.aiSystem.update({
        where: { id: aiSystemId },
        data: {
          systemReference,
          providerAddress,
          authorisedRepName,
          authorisedRepAddress,
          processesPersonalData,
        },
      });

      const updated = await db.aiConformityAssessment.update({
        where: { id: assessmentId },
        data: {
          declarationS3Key: s3Key,
          declarationGenerated: true,
          declarationGeneratedAt: generatedAt,
          signatory: dto.signatory,
          signatoryRole: dto.signatoryRole,
          standardsApplied: dto.standardsApplied,
          placeOfIssue,
        },
      });

      // Non-repudiable Ed25519 sign-off over the declaration descriptor (incl.
      // the PDF hash). Best-effort: if the signing key isn't configured, the
      // declaration is still generated — surfaced via signed:false.
      let signed = false;
      try {
        await this.signaturesService.create({
          organizationId,
          memberId,
          entityType: SignatureEntityType.ai_declaration,
          entityId: assessmentId,
          content: {
            assessmentId,
            aiSystemId,
            signatory: dto.signatory,
            signatoryRole: dto.signatoryRole,
            standardsApplied: dto.standardsApplied,
            systemReference,
            providerAddress,
            authorisedRepName,
            processesPersonalData,
            placeOfIssue,
            pdfSha256,
            generatedAt: generatedAt.toISOString(),
          },
        });
        signed = true;
      } catch (e) {
        this.logger.warn(
          `Declaration ${assessmentId} generated but not signed: ${
            e instanceof Error ? e.message : String(e)
          }`,
        );
      }

      this.logger.log(
        `Generated declaration of conformity for assessment ${assessmentId} -> ${s3Key} (signed=${signed})`,
      );
      return { ...updated, signed, pdfSha256 };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to generate declaration for assessment ${assessmentId}:`, error);
      throw error;
    }
  }

  /**
   * "Bring your own signature": the provider signs the declaration externally
   * (eIDAS QES / DocuSign / wet-ink) and uploads the signed PDF. We store it,
   * record its SHA-256, mark the assessment's declaration complete, and
   * platform-attest the upload (the binding signature is the provider's own).
   */
  async uploadSignedDeclaration(
    aiSystemId: string,
    assessmentId: string,
    organizationId: string,
    memberId: string | undefined,
    dto: UploadSignedDeclarationDto,
  ) {
    await this.findById(aiSystemId, organizationId);
    const assessment = await db.aiConformityAssessment.findFirst({
      where: { id: assessmentId, aiSystemId, organizationId },
      select: { id: true },
    });
    if (!assessment) {
      throw new NotFoundException(
        `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
      );
    }

    const pdfBuffer = Buffer.from(dto.fileData, 'base64');
    if (pdfBuffer.length === 0 || pdfBuffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      throw new BadRequestException('Uploaded file is not a valid PDF');
    }
    if (pdfBuffer.length > 25 * 1024 * 1024) {
      throw new BadRequestException('Signed declaration exceeds 25 MB');
    }

    const pdfSha256 = createHash('sha256').update(pdfBuffer).digest('hex');
    const s3Key = await this.attachmentsService.uploadToS3(
      pdfBuffer,
      dto.fileName ?? `declaration-${assessmentId}-signed.pdf`,
      'application/pdf',
      organizationId,
      'ai_declaration_signed',
      assessmentId,
    );

    const signedAt = new Date();
    const updated = await db.aiConformityAssessment.update({
      where: { id: assessmentId },
      data: {
        declarationS3Key: s3Key,
        declarationGenerated: true,
        declarationGeneratedAt: signedAt,
        ...(dto.signatory ? { signatory: dto.signatory } : {}),
        ...(dto.signatoryRole ? { signatoryRole: dto.signatoryRole } : {}),
      },
    });

    // Platform-attest the upload: who uploaded which externally-signed PDF, when.
    let attested = false;
    try {
      await this.signaturesService.create({
        organizationId,
        memberId,
        entityType: SignatureEntityType.ai_declaration,
        entityId: assessmentId,
        content: {
          assessmentId,
          aiSystemId,
          source: 'externally_signed_upload',
          signatory: dto.signatory ?? null,
          signatoryRole: dto.signatoryRole ?? null,
          pdfSha256,
          uploadedAt: signedAt.toISOString(),
        },
      });
      attested = true;
    } catch (e) {
      this.logger.warn(
        `Signed declaration ${assessmentId} stored but not attested: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    }

    this.logger.log(
      `Stored externally-signed declaration for assessment ${assessmentId} -> ${s3Key} (attested=${attested})`,
    );
    return { ...updated, attested, pdfSha256, s3Key };
  }

  async updateCeMarking(
    aiSystemId: string,
    assessmentId: string,
    organizationId: string,
  ) {
    try {
      await this.findById(aiSystemId, organizationId);

      const assessment = await db.aiConformityAssessment.findFirst({
        where: { id: assessmentId, aiSystemId, organizationId },
      });

      if (!assessment) {
        throw new NotFoundException(
          `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
        );
      }

      if (assessment.status !== 'passed') {
        throw new BadRequestException(
          'CE marking cannot be applied until the conformity assessment has passed. All steps must be completed.',
        );
      }

      if (!assessment.declarationGenerated) {
        throw new BadRequestException(
          'CE marking cannot be applied until the EU Declaration of Conformity has been generated.',
        );
      }

      const updated = await db.aiConformityAssessment.update({
        where: { id: assessmentId },
        data: {
          ceMarkingApplied: true,
          ceMarkingAppliedAt: new Date(),
        },
      });

      this.logger.log(
        `Applied CE marking on assessment ${assessmentId} for AI system ${aiSystemId}`,
      );
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      this.logger.error(`Failed to update CE marking for assessment ${assessmentId}:`, error);
      throw error;
    }
  }

  async getAssessmentDocuments(
    aiSystemId: string,
    assessmentId: string,
    organizationId: string,
  ) {
    try {
      await this.findById(aiSystemId, organizationId);

      const assessment = await db.aiConformityAssessment.findFirst({
        where: { id: assessmentId, aiSystemId, organizationId },
      });

      if (!assessment) {
        throw new NotFoundException(
          `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
        );
      }

      const documents: Array<{
        type: string;
        name: string;
        s3Key: string | null;
        generatedAt: Date | string | null;
      }> = [];

      if (assessment.technicalDocS3Key) {
        documents.push({
          type: 'technical_documentation',
          name: 'Technical Documentation (Art. 11)',
          s3Key: assessment.technicalDocS3Key,
          generatedAt: assessment.updatedAt,
        });
      }

      if (assessment.declarationS3Key) {
        documents.push({
          type: 'declaration_of_conformity',
          name: 'EU Declaration of Conformity (Art. 47)',
          s3Key: assessment.declarationS3Key,
          generatedAt: assessment.declarationGeneratedAt,
        });
      }

      for (const key of assessment.evidenceS3Keys) {
        documents.push({
          type: 'evidence',
          name: `Evidence: ${key.split('/').pop()}`,
          s3Key: key,
          generatedAt: null,
        });
      }

      // Attach a fresh 15-minute presigned download URL to each stored document
      // so the UI can actually let the user retrieve the PDF.
      const documentsWithUrls = await Promise.all(
        documents.map(async (d) => ({
          ...d,
          downloadUrl: d.s3Key
            ? await this.attachmentsService.getPresignedDownloadUrl(d.s3Key)
            : null,
        })),
      );

      // Surface the declaration's signature/attestation record(s) so the UI
      // can show who signed, when, the source, and the file fingerprint.
      const declarationSignatures = (
        await this.signaturesService.listForEntity(
          organizationId,
          SignatureEntityType.ai_declaration,
          assessmentId,
        )
      ).map((s) => ({
        id: s.id,
        signedAt: s.signedAt,
        payloadHash: s.payloadHash,
        algorithm: s.algorithm,
        signerName: s.member?.user?.name ?? s.member?.user?.email ?? null,
      }));

      return {
        assessmentId: assessment.id,
        ceMarkingApplied: assessment.ceMarkingApplied,
        ceMarkingAppliedAt: assessment.ceMarkingAppliedAt,
        documents: documentsWithUrls,
        declarationSignatures,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to get documents for assessment ${assessmentId}:`, error);
      throw error;
    }
  }

  private getHighRiskComplianceSteps() {
    return [
      { id: 'risk_management', title: 'Risk Management System (Art. 9)', completed: false },
      { id: 'data_governance', title: 'Data & Data Governance (Art. 10)', completed: false },
      { id: 'technical_doc', title: 'Technical Documentation (Art. 11)', completed: false },
      { id: 'record_keeping', title: 'Record-Keeping (Art. 12)', completed: false },
      { id: 'transparency', title: 'Transparency & Information (Art. 13)', completed: false },
      { id: 'human_oversight', title: 'Human Oversight (Art. 14)', completed: false },
      { id: 'accuracy_robustness', title: 'Accuracy, Robustness & Cybersecurity (Art. 15)', completed: false },
      { id: 'quality_management', title: 'Quality Management System (Art. 17)', completed: false },
      { id: 'conformity_assessment', title: 'Conformity Assessment (Art. 43)', completed: false },
      { id: 'eu_declaration', title: 'EU Declaration of Conformity (Art. 47)', completed: false },
      { id: 'ce_marking', title: 'CE Marking (Art. 48)', completed: false },
      { id: 'eu_database', title: 'Registration in EU Database (Art. 71)', completed: false },
    ];
  }

  // ========== P2: Foundation Model Risk Cards ==========

  /**
   * Get all available foundation model profiles.
   */
  getFoundationModels(): FoundationModelProfile[] {
    return FOUNDATION_MODELS;
  }

  /**
   * Match a provider/model name to a known foundation model profile.
   */
  matchFoundationModel(provider?: string | null, name?: string | null): FoundationModelProfile | null {
    return matchFoundationModel(provider, name);
  }

  // ========== P3: Auto-Create Risks on Classification ==========

  /**
   * Automatically create risk register entries when an AI system is classified.
   * Risks come from the matched foundation model profile + classification-specific risks.
   */
  private async autoCreateRisksForClassification(
    aiSystemId: string,
    organizationId: string,
    riskCategory: string,
    systemName: string,
    provider?: string | null,
  ) {
    try {
      // Check if risks already exist for this AI system to avoid duplicates
      const existingRisks = await db.risk.count({
        where: { aiSystemId, organizationId },
      });
      if (existingRisks > 0) {
        this.logger.log(`AI system ${aiSystemId} already has ${existingRisks} risks, skipping auto-creation`);
        return;
      }

      const risksToCreate: Array<{
        title: string;
        description: string;
        category: string;
        likelihood: string;
        impact: string;
      }> = [];

      // 1. Match foundation model and get known risks
      const modelProfile = matchFoundationModel(provider, systemName);
      if (modelProfile) {
        for (const risk of modelProfile.knownRisks) {
          risksToCreate.push({
            title: `[${systemName}] ${risk.title}`,
            description: risk.description,
            category: risk.category,
            likelihood: risk.likelihood,
            impact: risk.impact,
          });
        }
        this.logger.log(
          `Matched foundation model "${modelProfile.name}" — adding ${modelProfile.knownRisks.length} known risks`,
        );
      }

      // 2. Add classification-specific risks
      if (riskCategory === 'high_risk') {
        risksToCreate.push({
          title: `[${systemName}] Non-Compliance with EU AI Act High-Risk Requirements`,
          description:
            'Failure to meet Articles 9-15 requirements (risk management, data governance, technical documentation, logging, transparency, human oversight, accuracy/robustness/cybersecurity) could result in fines up to EUR 15 million or 3% of worldwide annual turnover.',
          category: 'regulatory',
          likelihood: 'possible',
          impact: 'severe',
        });
      } else if (riskCategory === 'prohibited') {
        risksToCreate.push({
          title: `[${systemName}] Prohibited AI Practice — Immediate Compliance Risk`,
          description:
            'This AI system has been classified as a prohibited practice under Article 5. It must be discontinued immediately. Penalties for prohibited practices can reach EUR 35 million or 7% of worldwide annual turnover.',
          category: 'regulatory',
          likelihood: 'very_likely',
          impact: 'severe',
        });
      }

      // 3. Create risks in database
      if (risksToCreate.length > 0) {
        for (const risk of risksToCreate) {
          await db.risk.create({
            data: {
              organizationId,
              aiSystemId,
              title: risk.title,
              description: risk.description,
              category: risk.category as any,
              likelihood: risk.likelihood as any,
              impact: risk.impact as any,
              status: 'open',
              treatmentStrategy: 'mitigate',
            },
          });
        }
        this.logger.log(
          `Auto-created ${risksToCreate.length} risks for AI system ${aiSystemId} (${riskCategory})`,
        );
      }
    } catch (error) {
      // Non-critical: log but don't fail the classification
      this.logger.warn(
        `Failed to auto-create risks for AI system ${aiSystemId}: ${error}`,
      );
    }
  }

  // ---------- Conformity-step evidence attachments ----------
  //
  // Attachments are stored polymorphically against the Attachment table
  // with entityType=conformity_step and a composite entityId
  // `${assessmentId}:${stepId}` (since steps are JSON inside the
  // assessment row, they have no real id of their own).
  //
  // Every method here first verifies the step's existence + org
  // ownership before delegating to AttachmentsService — the polymorphic
  // table can't enforce that on its own.

  private static stepEntityId(assessmentId: string, stepId: string): string {
    return `${assessmentId}:${stepId}`;
  }

  private async verifyStep(
    aiSystemId: string,
    assessmentId: string,
    stepId: string,
    organizationId: string,
  ): Promise<void> {
    const assessment = await db.aiConformityAssessment.findFirst({
      where: { id: assessmentId, aiSystemId, organizationId },
      select: { id: true, steps: true },
    });
    if (!assessment) {
      throw new NotFoundException(
        `Conformity assessment ${assessmentId} not found for AI system ${aiSystemId}`,
      );
    }
    const raw = assessment.steps as unknown;
    const steps =
      typeof raw === 'string'
        ? (() => {
            try {
              return JSON.parse(raw);
            } catch {
              return [];
            }
          })()
        : raw;
    if (
      !Array.isArray(steps) ||
      !steps.find((s: any) => s?.id === stepId)
    ) {
      throw new NotFoundException(
        `Step ${stepId} not found in assessment ${assessmentId}`,
      );
    }
  }

  async uploadStepAttachment(
    aiSystemId: string,
    assessmentId: string,
    stepId: string,
    organizationId: string,
    dto: UploadAttachmentDto,
    userId?: string,
  ) {
    await this.verifyStep(aiSystemId, assessmentId, stepId, organizationId);
    return this.attachmentsService.uploadAttachment(
      organizationId,
      AiSystemsService.stepEntityId(assessmentId, stepId),
      'conformity_step',
      dto,
      userId,
    );
  }

  async listStepAttachments(
    aiSystemId: string,
    assessmentId: string,
    stepId: string,
    organizationId: string,
  ) {
    await this.verifyStep(aiSystemId, assessmentId, stepId, organizationId);
    return this.attachmentsService.getAttachments(
      organizationId,
      AiSystemsService.stepEntityId(assessmentId, stepId),
      'conformity_step',
    );
  }

  async deleteStepAttachment(
    aiSystemId: string,
    assessmentId: string,
    stepId: string,
    organizationId: string,
    attachmentId: string,
  ): Promise<void> {
    await this.verifyStep(aiSystemId, assessmentId, stepId, organizationId);
    await this.attachmentsService.deleteAttachment(organizationId, attachmentId);
  }
}
