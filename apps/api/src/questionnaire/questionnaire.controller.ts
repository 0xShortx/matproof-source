import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
  Logger,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { resolveAiRouting } from '../ai/confidential-routing';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ParseQuestionnaireDto } from './dto/parse-questionnaire.dto';
import { ExportQuestionnaireDto } from './dto/export-questionnaire.dto';
import { AnswerSingleQuestionDto } from './dto/answer-single-question.dto';
import { AutoAnswerDto } from './dto/auto-answer.dto';
import { SaveAnswerDto } from './dto/save-answer.dto';
import { DeleteAnswerDto } from './dto/delete-answer.dto';
import { UploadAndParseDto } from './dto/upload-and-parse.dto';
import { ExportByIdDto } from './dto/export-by-id.dto';
import {
  QuestionnaireService,
  type ParsedQuestionnaireResult,
} from './questionnaire.service';
import {
  syncOrganizationEmbeddings,
  findSimilarContentBatch,
} from '../vector-store/lib';
import { generateAnswerFromContent } from '../trigger/questionnaire/answer-question-helpers';
import type { SupportedLocale } from '../auth/types';
import { db } from '@matproof/db';
import { TrustAccessService } from '../trust-portal/trust-access.service';
import {
  createSafeSSESender,
  setupSSEHeaders,
  sanitizeErrorMessage,
} from '../utils/sse-utils';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { ApiSecurity } from '@nestjs/swagger';
import { OrganizationId } from '../auth/auth-context.decorator';

@ApiTags('Questionnaire')
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@Controller({
  path: 'questionnaire',
  version: '1',
})
export class QuestionnaireController {
  private readonly logger = new Logger(QuestionnaireController.name);

  constructor(
    private readonly questionnaireService: QuestionnaireService,
    private readonly trustAccessService: TrustAccessService,
  ) {}

  @Post('parse')
  @ApiOperation({
    summary: 'Parse a questionnaire',
    description:
      'Extract the questions from a security questionnaire that has already been uploaded. Returns the questions without answering them.',
  })
  @RequirePermission('questionnaire', 'read')
  @ApiConsumes('application/json')
  @ApiOkResponse({
    description: 'Parsed questionnaire content',
    type: Object,
  })
  async parseQuestionnaire(
    @Body() dto: ParseQuestionnaireDto,
  ): Promise<ParsedQuestionnaireResult> {
    return this.questionnaireService.parseQuestionnaire(dto);
  }

  @Post('answer-single')
  @ApiOperation({
    summary: 'Answer one question',
    description:
      "Draft an answer to a single question from this organisation's policies, controls and knowledge base. Every answer names the sources it was built from.",
  })
  @RequirePermission('questionnaire', 'update')
  @ApiConsumes('application/json')
  @ApiOkResponse({
    description: 'Generated single answer result',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        data: {
          type: 'object',
          properties: {
            questionIndex: { type: 'number' },
            question: { type: 'string' },
            answer: { type: 'string', nullable: true },
            sources: { type: 'array', items: { type: 'object' } },
            error: { type: 'string', nullable: true },
          },
        },
      },
    },
  })
  async answerSingleQuestion(@Body() dto: AnswerSingleQuestionDto) {
    const result = await this.questionnaireService.answerSingleQuestion(dto);
    return {
      success: result.success,
      data: {
        questionIndex: result.questionIndex,
        question: result.question,
        answer: result.answer,
        sources: result.sources,
        error: result.error,
      },
    };
  }

  @Post('save-answer')
  @ApiOperation({
    summary: 'Save an answer',
    description: 'Store the final answer to one question, replacing any draft.',
  })
  @RequirePermission('questionnaire', 'update')
  @ApiConsumes('application/json')
  @ApiOkResponse({
    description: 'Save manual or generated answer',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        error: { type: 'string', nullable: true },
      },
    },
  })
  async saveAnswer(@Body() dto: SaveAnswerDto) {
    return this.questionnaireService.saveAnswer(dto);
  }

  @Post('delete-answer')
  @ApiOperation({
    summary: 'Delete an answer',
    description:
      'Remove the stored answer to one question. The question itself stays.',
  })
  @RequirePermission('questionnaire', 'delete')
  @ApiConsumes('application/json')
  @ApiOkResponse({
    description: 'Delete questionnaire answer',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        error: { type: 'string', nullable: true },
      },
    },
  })
  async deleteAnswer(@Body() dto: DeleteAnswerDto) {
    return this.questionnaireService.deleteAnswer(dto);
  }

  @Post('export')
  @ApiOperation({
    summary: 'Export a questionnaire',
    description:
      'Return the stored questionnaire and its answers as a file in the format it arrived in.',
  })
  @RequirePermission('questionnaire', 'read')
  @ApiConsumes('application/json')
  @ApiProduces(
    'application/pdf',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOkResponse({
    description: 'Export questionnaire by ID to specified format',
  })
  async exportById(
    @Body() dto: ExportByIdDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const result = await this.questionnaireService.exportById(dto);

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );

    res.send(result.fileBuffer);
  }

  @Post('upload-and-parse')
  @ApiOperation({
    summary: 'Upload and parse a questionnaire',
    description:
      'Take a file already in storage, extract its questions, save them, and return the questionnaire id. No answers are generated.',
  })
  @RequirePermission('questionnaire', 'create')
  @ApiConsumes('application/json')
  @ApiOkResponse({
    description:
      'Upload file, parse questions (no answers), save to DB, return questionnaireId',
    schema: {
      type: 'object',
      properties: {
        questionnaireId: { type: 'string' },
        totalQuestions: { type: 'number' },
      },
    },
  })
  async uploadAndParse(@Body() dto: UploadAndParseDto) {
    return this.questionnaireService.uploadAndParse(dto);
  }

  @Post('upload-and-parse/upload')
  @ApiOperation({
    summary: 'Upload a file and parse it',
    description:
      'The same as upload-and-parse, for a multipart file upload rather than a file already in storage.',
  })
  @RequirePermission('questionnaire', 'create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Questionnaire file (PDF, image, XLSX, CSV, TXT)',
        },
        organizationId: {
          type: 'string',
          description: 'Organization ID',
        },
        source: {
          type: 'string',
          enum: ['internal', 'external'],
          default: 'internal',
          description: 'Source of the upload',
        },
      },
      required: ['file', 'organizationId'],
    },
  })
  @ApiOkResponse({
    description:
      'Upload file, parse questions (no answers), save to DB, return questionnaireId',
    schema: {
      type: 'object',
      properties: {
        questionnaireId: { type: 'string' },
        totalQuestions: { type: 'number' },
      },
    },
  })
  async uploadAndParseUpload(
    @UploadedFile() file: Express.Multer.File,
    @Body()
    body: {
      organizationId: string;
      source?: 'internal' | 'external';
    },
  ) {
    if (!file) {
      throw new BadRequestException('file is required');
    }
    if (!body.organizationId) {
      throw new BadRequestException('organizationId is required');
    }

    const dto: UploadAndParseDto = {
      organizationId: body.organizationId,
      fileName: file.originalname,
      fileType: file.mimetype,
      fileData: file.buffer.toString('base64'),
      source: body.source || 'internal',
    };

    return this.questionnaireService.uploadAndParse(dto);
  }

  @Post('parse/upload')
  @ApiOperation({
    summary: 'Upload a file and extract its questions',
    description:
      'Multipart upload that returns the questions found in the file without storing a questionnaire.',
  })
  @RequirePermission('questionnaire', 'create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Questionnaire file (PDF, image, XLSX, CSV, TXT)',
        },
        organizationId: {
          type: 'string',
          description: 'Organization to use for generating answers',
        },
        format: {
          type: 'string',
          enum: ['pdf', 'csv', 'xlsx'],
          default: 'xlsx',
          description: 'Output format (defaults to XLSX)',
        },
        source: {
          type: 'string',
          enum: ['internal', 'external'],
          default: 'internal',
          description:
            'Indicates if the request originated from our UI (internal) or trust portal (external).',
        },
      },
      required: ['file', 'organizationId'],
    },
  })
  @ApiProduces(
    'application/pdf',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  async parseQuestionnaireUpload(
    @UploadedFile() file: Express.Multer.File,
    @Body()
    body: {
      organizationId: string;
      format?: 'pdf' | 'csv' | 'xlsx';
      source?: 'internal' | 'external';
    },
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    if (!file) {
      throw new BadRequestException('file is required');
    }
    if (!body.organizationId) {
      throw new BadRequestException('organizationId is required');
    }

    const dto: ExportQuestionnaireDto = {
      fileData: file.buffer.toString('base64'),
      fileType: file.mimetype,
      organizationId: body.organizationId,
      fileName: file.originalname,
      vendorName: undefined,
      format: body.format || 'xlsx',
      source: body.source || 'internal',
    };

    const result = await this.questionnaireService.autoAnswerAndExport(dto);

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    res.setHeader(
      'X-Question-Count',
      String(result.questionsAndAnswers.length),
    );

    res.send(result.fileBuffer);
  }

  @Post('parse/upload/token')
  @ApiOperation({
    summary: 'Extract questions using a trust access token',
    description:
      'The same extraction, authorised by a trust portal access token instead of an API key, so a prospect can use it from the trust portal.',
  })
  @RequirePermission('questionnaire', 'create')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiQuery({
    name: 'token',
    required: true,
    description: 'Trust access token for authentication',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Questionnaire file (PDF, image, XLSX, CSV, TXT)',
        },
        format: {
          type: 'string',
          enum: ['pdf', 'csv', 'xlsx'],
          default: 'xlsx',
          description:
            'Output format (ignored - always exports all formats as ZIP)',
        },
      },
      required: ['file'],
    },
  })
  @ApiProduces('application/zip')
  async parseQuestionnaireUploadByToken(
    @UploadedFile() file: Express.Multer.File,
    @Query('token') token: string,
    @Body()
    body: {
      format?: 'pdf' | 'csv' | 'xlsx';
    },
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    if (!file) {
      throw new BadRequestException('file is required');
    }
    if (!token) {
      throw new BadRequestException('token is required');
    }

    // Validate token and get organizationId
    const organizationId =
      await this.trustAccessService.validateAccessTokenAndGetOrganizationId(
        token,
      );

    const dto: ExportQuestionnaireDto = {
      fileData: file.buffer.toString('base64'),
      fileType: file.mimetype,
      organizationId,
      fileName: file.originalname,
      vendorName: undefined,
      format: body.format || 'xlsx',
      source: 'external', // Always external for token-based access
      exportInAllExtensions: true, // Export in all formats (PDF, CSV, XLSX) as ZIP
    };

    const result = await this.questionnaireService.autoAnswerAndExport(dto);

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    res.setHeader(
      'X-Question-Count',
      String(result.questionsAndAnswers.length),
    );

    res.send(result.fileBuffer);
  }

  @Post('answers/export')
  @ApiOperation({
    summary: 'Answer a questionnaire and export it',
    description:
      "Answer every question in a stored questionnaire from this organisation's own material, then return the completed file.",
  })
  @RequirePermission('questionnaire', 'read')
  @ApiConsumes('application/json')
  @ApiProduces(
    'application/pdf',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  async autoAnswerAndExport(
    @Body() dto: ExportQuestionnaireDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const result = await this.questionnaireService.autoAnswerAndExport(dto);

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    res.setHeader(
      'X-Question-Count',
      String(result.questionsAndAnswers.length),
    );

    res.send(result.fileBuffer);
  }

  @Post('answers/export/upload')
  @ApiOperation({
    summary: 'Upload, answer and export',
    description: 'The same, starting from a multipart file upload.',
  })
  @RequirePermission('questionnaire', 'read')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Questionnaire file (PDF, image, XLSX, CSV, TXT)',
        },
        organizationId: {
          type: 'string',
          description: 'Organization to use for answer generation',
        },
        format: {
          type: 'string',
          enum: ['pdf', 'csv', 'xlsx'],
          default: 'xlsx',
          description: 'Output format (defaults to XLSX)',
        },
      },
      required: ['file', 'organizationId'],
    },
  })
  @ApiProduces(
    'application/pdf',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  async autoAnswerAndExportUpload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { organizationId: string; format?: 'pdf' | 'csv' | 'xlsx' },
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    if (!file) {
      throw new BadRequestException('file is required');
    }
    if (!body.organizationId) {
      throw new BadRequestException('organizationId is required');
    }

    const dto: ExportQuestionnaireDto = {
      fileData: file.buffer.toString('base64'),
      fileType: file.mimetype,
      organizationId: body.organizationId,
      fileName: file.originalname,
      vendorName: undefined,
      format: body.format || 'xlsx',
    };

    const result = await this.questionnaireService.autoAnswerAndExport(dto);

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    res.setHeader(
      'X-Question-Count',
      String(result.questionsAndAnswers.length),
    );

    res.send(result.fileBuffer);
  }

  @Post('auto-answer')
  @ApiOperation({
    summary: 'Answer every question',
    description:
      'Draft an answer to every question in a questionnaire and return them without exporting a file.',
  })
  @RequirePermission('questionnaire', 'update')
  @ApiConsumes('application/json')
  @ApiProduces('text/event-stream')
  async autoAnswer(
    @OrganizationId() organizationId: string,
    @Body() dto: AutoAnswerDto,
    @Res() res: Response,
  ): Promise<void> {
    setupSSEHeaders(res);
    const send = createSafeSSESender(res);

    try {
      // Get org locale for answer generation
      let locale: SupportedLocale = 'en';
      try {
        const org = await db.organization.findUnique({
          where: { id: organizationId },
          select: { locale: true },
        });
        const supported: SupportedLocale[] = [
          'en',
          'de',
          'fr',
          'es',
          'nl',
          'it',
        ];
        if (org?.locale && supported.includes(org.locale as SupportedLocale)) {
          locale = org.locale as SupportedLocale;
        }
      } catch {
        // Default to 'en'
      }

      // Step 1: Sync organization embeddings once
      try {
        await syncOrganizationEmbeddings(organizationId);
      } catch (error) {
        this.logger.warn('Failed to sync organization embeddings', {
          organizationId: organizationId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }

      const questionsToAnswer = dto.questionsAndAnswers
        .map((qa, index) => ({
          question: qa.question,
          answer: qa.answer ?? null,
          index: qa._originalIndex ?? index,
        }))
        .filter(
          (qa) => !qa.answer || (qa.answer && qa.answer.trim().length === 0),
        );

      if (questionsToAnswer.length === 0) {
        send({
          type: 'complete',
          total: 0,
          answered: 0,
          answers: [],
        });
        return;
      }

      send({
        type: 'progress',
        total: questionsToAnswer.length,
        completed: 0,
        remaining: questionsToAnswer.length,
        phase: 'searching',
      });

      // Step 2: Batch search - generates all embeddings in ONE API call (saves ~5-10 seconds)
      const searchStartTime = Date.now();
      const allSimilarContent = await findSimilarContentBatch(
        questionsToAnswer.map((qa) => qa.question),
        organizationId,
      );
      const searchTime = Date.now() - searchStartTime;

      this.logger.log(
        `Batch search completed in ${searchTime}ms for ${questionsToAnswer.length} questions`,
      );

      send({
        type: 'progress',
        total: questionsToAnswer.length,
        completed: 0,
        remaining: questionsToAnswer.length,
        phase: 'generating',
        searchTimeMs: searchTime,
      });

      const results: Array<{
        questionIndex: number;
        question: string;
        answer: string | null;
        sources?: unknown;
        error?: string;
      }> = [];

      // Confidential AI Mode is per-org; resolve once for the whole batch.
      const batchConfidential = await resolveAiRouting(organizationId);

      // Step 3: Generate answers in parallel using pre-fetched content (still streams!)
      await Promise.all(
        questionsToAnswer.map(async (qa, i) => {
          try {
            const similarContent = allSimilarContent[i] || [];
            const result = await generateAnswerFromContent(
              qa.question,
              similarContent,
              locale,
              batchConfidential,
            );

            // Save answer to database if questionnaireId is provided
            if (dto.questionnaireId && result.answer) {
              try {
                await this.questionnaireService.saveGeneratedAnswerPublic({
                  questionnaireId: dto.questionnaireId,
                  questionIndex: qa.index,
                  answer: result.answer,
                  sources: result.sources,
                });
              } catch (saveError) {
                this.logger.warn('Failed to save answer to database', {
                  questionnaireId: dto.questionnaireId,
                  questionIndex: qa.index,
                  error:
                    saveError instanceof Error
                      ? saveError.message
                      : 'Unknown error',
                });
              }
            }

            // A generation failure (provider down, out of credits, ...) is not
            // "no evidence": keep the error so the client can say so.
            const generationError = result.error
              ? 'The AI service could not generate an answer. Please try again later.'
              : undefined;

            send({
              type: 'answer',
              questionIndex: qa.index,
              question: qa.question,
              answer: result.answer,
              sources: result.sources,
              success: result.answer !== null,
              ...(generationError ? { error: generationError } : {}),
            });

            results.push({
              questionIndex: qa.index,
              question: qa.question,
              answer: result.answer,
              sources: result.sources,
              ...(generationError ? { error: generationError } : {}),
            });
          } catch (error) {
            const errorPayload = {
              questionIndex: qa.index,
              question: qa.question,
              answer: null,
              sources: [],
              error: sanitizeErrorMessage(error),
            };

            send({
              type: 'answer',
              ...errorPayload,
              success: false,
            });

            results.push(errorPayload);
          }
        }),
      );

      const failed = results.filter((r) => r.error).length;
      if (failed > 0) {
        this.logger.error(
          `Auto-answer: answer generation failed ${JSON.stringify({
            organizationId,
            questionnaireId: dto.questionnaireId,
            failed,
            total: questionsToAnswer.length,
          })}`,
        );
      }

      send({
        type: 'complete',
        total: questionsToAnswer.length,
        answered: results.filter((r) => r.answer).length,
        failed,
        answers: results,
        searchTimeMs: searchTime,
      });
    } catch (error) {
      const safeErrorMessage = sanitizeErrorMessage(error);
      this.logger.error('Error in auto-answer stream', {
        organizationId: organizationId,
        error: safeErrorMessage,
      });
      send({
        type: 'error',
        error: safeErrorMessage,
      });
    } finally {
      res.end();
    }
  }
}
