import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import {
  db,
  CsrdAnswerStatus,
  CsrdQuestionnaireStatus,
  EsgEventType,
} from '@matproof/db';
import { randomUUID } from 'crypto';
import {
  IsOptional,
  IsBoolean,
  IsNumber,
  IsString,
  IsArray,
} from 'class-validator';
import { Public } from '../auth/public.decorator';

/**
 * Public CSRD Supplier Portal API (no auth required — token-gated).
 *
 * Endpoints:
 *   GET  /v1/csrd-portal/:token       — fetch questionnaire for supplier
 *   PATCH /v1/csrd-portal/:token/responses/:questionKey — submit an answer
 *   POST  /v1/csrd-portal/:token/submit — mark questionnaire as submitted
 */

class SubmitAnswerDto {
  @IsOptional() @IsBoolean() answerBoolean?: boolean;
  @IsOptional() @IsNumber() answerNumeric?: number;
  @IsOptional() @IsString() answerText?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) answerOptions?: string[];
}

@ApiTags('CSRD Supplier Portal (public)')
/**
 * Supplier-facing portal: authenticated by the unguessable supplierAccessToken
 * in the path, not by a session — suppliers are not Matproof users. Marked
 * @Public deliberately so the unguarded-controller test can tell this apart from
 * a controller where the guard was simply forgotten.
 */
@Public()
@Controller({ path: 'csrd-portal', version: '1' })
export class CsrdPortalController {
  // ── Get questionnaire by token ─────────────────────────────────────────────

  @Get(':token')
  @ApiOperation({
    summary: 'Get questionnaire by supplier access token',
    description:
      'Public endpoint — no auth. Returns the questionnaire, all questions, and existing answers.',
  })
  @ApiParam({ name: 'token', description: 'supplierAccessToken UUID' })
  async getQuestionnaire(@Param('token') token: string) {
    const questionnaire = await db.csrdVendorQuestionnaire.findFirst({
      where: { supplierAccessToken: token },
      select: {
        id: true,
        questionnaireType: true,
        reportingYear: true,
        status: true,
        dueDate: true,
        vendorEsgProfileId: true,
      },
    });

    if (!questionnaire) {
      throw new NotFoundException(
        'Questionnaire not found or link has expired.',
      );
    }

    const [responses, vendorProfile] = await Promise.all([
      db.csrdQuestionnaireResponse.findMany({
        where: { questionnaireId: questionnaire.id },
        orderBy: { questionKey: 'asc' },
      }),
      db.vendorEsgProfile.findUnique({
        where: { id: questionnaire.vendorEsgProfileId },
        include: { vendor: { select: { name: true } } },
      }),
    ]);

    return {
      id: questionnaire.id,
      questionnaireType: questionnaire.questionnaireType,
      reportingYear: questionnaire.reportingYear,
      status: questionnaire.status,
      dueDate: questionnaire.dueDate,
      vendorName: vendorProfile?.vendor?.name ?? 'Your organisation',
      responses,
      totalQuestions: responses.length,
      answeredQuestions: responses.filter((r) => r.status !== 'not_answered')
        .length,
    };
  }

  // ── Submit a single answer ─────────────────────────────────────────────────

  @Patch(':token/responses/:questionKey')
  @ApiOperation({
    summary: 'Submit or update a single answer',
    description:
      'Supplier submits an answer for one question. Can be called multiple times (last write wins).',
  })
  async submitAnswer(
    @Param('token') token: string,
    @Param('questionKey') questionKey: string,
    @Body() dto: SubmitAnswerDto,
  ) {
    const questionnaire = await db.csrdVendorQuestionnaire.findFirst({
      where: { supplierAccessToken: token },
      select: { id: true, status: true, vendorEsgProfileId: true },
    });

    if (!questionnaire) throw new NotFoundException('Questionnaire not found.');
    if (
      questionnaire.status === 'submitted' ||
      questionnaire.status === 'under_review'
    ) {
      throw new BadRequestException(
        'This questionnaire has already been submitted.',
      );
    }

    const hasAnswer =
      dto.answerBoolean !== undefined ||
      dto.answerNumeric !== undefined ||
      (dto.answerText !== undefined && dto.answerText !== '') ||
      (dto.answerOptions !== undefined && dto.answerOptions.length > 0);

    const updated = await db.csrdQuestionnaireResponse.updateMany({
      where: { questionnaireId: questionnaire.id, questionKey },
      data: {
        answerBoolean: dto.answerBoolean ?? null,
        answerNumeric: dto.answerNumeric ?? null,
        answerText: dto.answerText ?? null,
        answerOptions: dto.answerOptions ?? [],
        status: hasAnswer
          ? CsrdAnswerStatus.answered
          : CsrdAnswerStatus.not_answered,
        updatedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      throw new NotFoundException(
        `Question ${questionKey} not found in this questionnaire.`,
      );
    }

    // Update completion counter on questionnaire
    const answeredCount = await db.csrdQuestionnaireResponse.count({
      where: {
        questionnaireId: questionnaire.id,
        status: { not: 'not_answered' },
      },
    });
    const totalCount = await db.csrdQuestionnaireResponse.count({
      where: { questionnaireId: questionnaire.id },
    });

    await db.csrdVendorQuestionnaire.update({
      where: { id: questionnaire.id },
      data: {
        answeredQuestions: answeredCount,
        totalQuestions: totalCount,
        status:
          answeredCount > 0
            ? CsrdQuestionnaireStatus.in_progress
            : CsrdQuestionnaireStatus.sent,
      },
    });

    return { questionKey, status: hasAnswer ? 'answered' : 'cleared' };
  }

  // ── Final submission ──────────────────────────────────────────────────────

  @Patch(':token/submit')
  @ApiOperation({
    summary: 'Mark questionnaire as submitted',
    description:
      'Supplier marks the questionnaire as complete. Triggers answer import into VendorEsgProfile.',
  })
  async submitQuestionnaire(@Param('token') token: string) {
    const questionnaire = await db.csrdVendorQuestionnaire.findFirst({
      where: { supplierAccessToken: token },
      select: {
        id: true,
        status: true,
        questionnaireType: true,
        reportingYear: true,
        answeredQuestions: true,
        totalQuestions: true,
        vendorEsgProfileId: true,
      },
    });

    if (!questionnaire) throw new NotFoundException('Questionnaire not found.');
    if (
      questionnaire.status === 'submitted' ||
      questionnaire.status === 'under_review'
    ) {
      throw new BadRequestException('Already submitted.');
    }

    const [responses, vendorProfile] = await Promise.all([
      db.csrdQuestionnaireResponse.findMany({
        where: { questionnaireId: questionnaire.id },
      }),
      db.vendorEsgProfile.findUnique({
        where: { id: questionnaire.vendorEsgProfileId },
        select: { vendorId: true, id: true },
      }),
    ]);

    if (!vendorProfile)
      throw new NotFoundException('Vendor profile not found.');

    await db.csrdVendorQuestionnaire.update({
      where: { id: questionnaire.id },
      data: {
        status: CsrdQuestionnaireStatus.submitted,
        submittedAt: new Date(),
      },
    });

    // Auto-import known answers back into VendorEsgProfile
    await importAnswersToEsgProfile(vendorProfile.vendorId, responses);

    // Immutable audit log
    await db.esgMonitoringLog.create({
      data: {
        vendorId: vendorProfile.vendorId,
        eventType: EsgEventType.questionnaire_submitted,
        summary: `Supplier submitted ${questionnaire.questionnaireType} questionnaire (FY${questionnaire.reportingYear})`,
        data: {
          questionnaireId: questionnaire.id,
          type: questionnaire.questionnaireType,
          answeredQuestions: questionnaire.answeredQuestions,
          totalQuestions: questionnaire.totalQuestions,
        },
        source: 'supplier_portal',
      },
    });

    return { submitted: true };
  }
}

// ─── Answer Import: map known question keys → VendorEsgProfile fields ──────────

async function importAnswersToEsgProfile(
  vendorId: string,
  responses: Array<{
    questionKey: string;
    answerBoolean: boolean | null;
    answerNumeric: number | null;
    answerText: string | null;
    status: string;
  }>,
) {
  const answered = responses.filter((r) => r.status !== 'not_answered');
  if (answered.length === 0) return;

  const profileUpdate: Record<string, unknown> = {};

  for (const r of answered) {
    switch (r.questionKey) {
      // VSME B1 / General
      case 'B1_employee_count':
      case 'GEN_employee_count':
      case 'S2_employee_count':
        if (r.answerNumeric !== null) {
          profileUpdate.employeeCount = Math.round(r.answerNumeric);
          // Auto-set value chain cap flag if <1,000 employees
          if (r.answerNumeric < 1000) {
            profileUpdate.isValueChainCapped = true;
            profileUpdate.useVsmeBasicModule = true;
          }
        }
        break;

      // Anti-corruption policy
      case 'B8_has_anti_corruption_policy':
      case 'G1_has_anti_corruption_policy':
        if (r.answerBoolean !== null) {
          profileUpdate.hasAntiCorruptionPolicy = r.answerBoolean;
        }
        break;

      // Whistleblower channel
      case 'G1_has_whistleblower_channel':
        if (r.answerBoolean !== null) {
          profileUpdate.hasWhistleblowerChannel = r.answerBoolean;
        }
        break;

      // GHG Scope 1
      case 'B2_ghg_scope1_tco2e':
      case 'E1_ghg_scope1_tco2e':
      case 'E1_1_scope1_tco2e':
      case 'E1_6_scope1_tco2e':
        // Scope 1 stored in monitoring log only (not a profile field, part of Scope3Inventory)
        break;
    }
  }

  if (Object.keys(profileUpdate).length > 0) {
    await db.vendorEsgProfile.update({
      where: { vendorId },
      data: profileUpdate as any,
    });
  }
}

/**
 * Generate a secure access token for a questionnaire.
 * Called from CsrdService.createQuestionnaire when sentToEmail is provided.
 */
export function generateSupplierAccessToken(): string {
  return randomUUID();
}
