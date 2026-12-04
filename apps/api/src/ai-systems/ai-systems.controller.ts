import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  HttpCode,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { CreateAiSystemDto } from './dto/create-ai-system.dto';
import { UpdateAiSystemDto } from './dto/update-ai-system.dto';
import { ClassifyAiSystemDto } from './dto/classify-ai-system.dto';
import { UpdateAssessmentStepDto } from './dto/update-assessment-step.dto';
import { GenerateDeclarationDto } from './dto/generate-declaration.dto';
import { UploadSignedDeclarationDto } from './dto/upload-signed-declaration.dto';
import { UploadAttachmentDto } from '../attachments/upload-attachment.dto';
import { ChangeLedgerService } from './change-ledger.service';
import { ReviewChangeDto } from './dto/review-change.dto';
import { AiSystemsService } from './ai-systems.service';

@ApiTags('AI Systems')
@Controller({ path: 'ai-systems', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class AiSystemsController {
  constructor(
    private readonly aiSystemsService: AiSystemsService,
    private readonly changeLedger: ChangeLedgerService,
  ) {}

  @Get('changes/unreviewed')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Unreviewed substantial-modification entries across the organization',
    description:
      'Drives the tripwire badge. Returns ledger entries with verdict `substantial` or `needs_review` that no one has signed off yet — the cross-system answer to "which of my systems just voided their Art. 111 exemption?".',
  })
  @ApiResponse({ status: 200, description: 'Unreviewed entries, newest first' })
  async listUnreviewedChanges(@OrganizationId() organizationId: string) {
    return this.changeLedger.listUnreviewed(organizationId);
  }

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List all AI systems for organization' })
  @ApiResponse({ status: 200, description: 'List of AI systems' })
  async getAllAiSystems(
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const systems = await this.aiSystemsService.findAllByOrganization(organizationId);

    return {
      data: systems,
      count: systems.length,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Get('stats')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get AI system statistics' })
  @ApiResponse({ status: 200, description: 'AI system statistics' })
  async getStats(
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.getStats(organizationId);
  }

  @Get('foundation-models')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get pre-built foundation model risk profiles',
    description: 'Returns risk profiles for known AI foundation models (GPT-4, Claude, Llama, Gemini, Mistral). Use when registering a new AI system to auto-populate known risks.',
  })
  @ApiResponse({ status: 200, description: 'List of foundation model profiles' })
  async getFoundationModels() {
    return { data: this.aiSystemsService.getFoundationModels() };
  }

  @Get(':id')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get a single AI system' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'AI system details' })
  @ApiResponse({ status: 404, description: 'AI system not found' })
  async getAiSystemById(
    @Param('id') aiSystemId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const system = await this.aiSystemsService.findById(aiSystemId, organizationId);

    return {
      ...system,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post()
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Register a new AI system' })
  @ApiBody({ type: CreateAiSystemDto })
  @ApiResponse({ status: 201, description: 'AI system created' })
  async createAiSystem(
    @Body() dto: CreateAiSystemDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const system = await this.aiSystemsService.create(
      organizationId,
      dto,
      authContext.memberId,
    );

    return {
      ...system,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Patch(':id')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update an AI system' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiBody({ type: UpdateAiSystemDto })
  @ApiResponse({ status: 200, description: 'AI system updated' })
  @ApiResponse({ status: 404, description: 'AI system not found' })
  async updateAiSystem(
    @Param('id') aiSystemId: string,
    @Body() dto: UpdateAiSystemDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const updated = await this.aiSystemsService.updateById(
      aiSystemId,
      organizationId,
      dto,
      authContext.memberId,
    );

    return {
      ...updated,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Get(':id/changes')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Change ledger for an AI system',
    description:
      'Append-only record of every compliance-relevant change, each with a substantial-modification verdict (Art. 3(23) / 43(4) / 111), the rationale, and the rule ids that fired. Newest first.',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Ledger entries, newest first' })
  async listChanges(
    @Param('id') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.changeLedger.listForAiSystem(aiSystemId, organizationId);
  }

  @Post(':id/changes/:entryId/review')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Sign off a change-ledger entry',
    description:
      'Records a human decision on the engine verdict. This is the only permitted write to an append-only row: the original verdict, rationale and snapshots are never modified. A reviewer who disagrees passes `finalVerdict`, and both answers remain visible.',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'entryId', description: 'Change ledger entry ID' })
  @ApiBody({ type: ReviewChangeDto })
  @ApiResponse({ status: 201, description: 'Updated entry' })
  @ApiResponse({ status: 404, description: 'Entry not found in organization' })
  async reviewChange(
    @Param('id') aiSystemId: string,
    @Param('entryId') entryId: string,
    @Body() dto: ReviewChangeDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.changeLedger.review({
      entryId,
      organizationId,
      memberId: authContext.memberId,
      finalVerdict: dto.finalVerdict as never,
      note: dto.note,
    });
  }

  @Delete(':id')
  @RequirePermission('finding', 'delete')
  @ApiOperation({ summary: 'Delete an AI system' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'AI system deleted' })
  @ApiResponse({ status: 404, description: 'AI system not found' })
  async deleteAiSystem(
    @Param('id') aiSystemId: string,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const result = await this.aiSystemsService.deleteById(
      aiSystemId,
      organizationId,
      authContext.memberId,
    );

    return {
      ...result,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Post(':id/classify')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Classify AI system risk level (Art. 6 + Annex III)' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiBody({ type: ClassifyAiSystemDto })
  @ApiResponse({ status: 200, description: 'AI system classified' })
  async classifyAiSystem(
    @Param('id') aiSystemId: string,
    @Body() dto: ClassifyAiSystemDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    const updated = await this.aiSystemsService.classify(
      aiSystemId,
      organizationId,
      dto,
      authContext.memberId,
    );

    return {
      ...updated,
      authType: authContext.authType,
      ...(authContext.userId &&
        authContext.userEmail && {
          authenticatedUser: {
            id: authContext.userId,
            email: authContext.userEmail,
          },
        }),
    };
  }

  @Get(':id/conformity-checklist/run-status')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get the live conformity-checklist-task run status',
    description:
      'Returns the live state of the most recent conformity-checklist-task for this AI system. Used by the UI to poll while the "Generating conformity checklist..." badge is visible. When no run is in-flight, returns isCompleted=true.',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Run status' })
  @ApiResponse({ status: 404, description: 'No conformity assessment found' })
  async getChecklistRunStatus(
    @Param('id') id: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.getChecklistRunStatus(id, organizationId);
  }

  @Get(':id/compliance')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'Get compliance checklist status for AI system' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Compliance status' })
  async getComplianceStatus(
    @Param('id') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.getComplianceStatus(aiSystemId, organizationId);
  }

  @Patch(':id/assessments/:assessmentId/steps/:stepId')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Update a conformity assessment step' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiParam({ name: 'stepId', description: 'Step ID within the assessment' })
  @ApiBody({ type: UpdateAssessmentStepDto })
  @ApiResponse({ status: 200, description: 'Assessment step updated' })
  async updateAssessmentStep(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @Param('stepId') stepId: string,
    @Body() dto: UpdateAssessmentStepDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.updateAssessmentStep(
      aiSystemId,
      assessmentId,
      stepId,
      organizationId,
      dto,
    );
  }

  // ---------- Per-step evidence attachments ----------

  @Post(':id/assessments/:assessmentId/steps/:stepId/attachments')
  @HttpCode(201)
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Upload an evidence attachment to a conformity step',
    description:
      'File is sent base64-encoded in the body (UploadAttachmentDto). The Attachment row is stored polymorphically with entityType=conformity_step and entityId={assessmentId}:{stepId}. Cross-org + step existence is verified server-side.',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiParam({ name: 'stepId', description: 'Step ID within the assessment' })
  @ApiBody({ type: UploadAttachmentDto })
  @ApiResponse({ status: 201, description: 'Attachment uploaded' })
  @ApiResponse({ status: 404, description: 'Assessment or step not found' })
  async uploadStepAttachment(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @Param('stepId') stepId: string,
    @Body() dto: UploadAttachmentDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.aiSystemsService.uploadStepAttachment(
      aiSystemId,
      assessmentId,
      stepId,
      organizationId,
      dto,
      authContext.userId ?? dto.userId,
    );
  }

  @Get(':id/assessments/:assessmentId/steps/:stepId/attachments')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'List evidence attachments for a conformity step',
    description:
      'Returns the attachments tied to the (assessmentId, stepId) pair. Each entry includes a fresh 15-minute presigned download URL.',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiParam({ name: 'stepId', description: 'Step ID within the assessment' })
  @ApiResponse({ status: 200, description: 'Attachment list with download URLs' })
  async listStepAttachments(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @Param('stepId') stepId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.listStepAttachments(
      aiSystemId,
      assessmentId,
      stepId,
      organizationId,
    );
  }

  @Delete(':id/assessments/:assessmentId/steps/:stepId/attachments/:attachmentId')
  @HttpCode(204)
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Delete an evidence attachment from a conformity step',
    description:
      'Removes the Attachment row + the S3 object. Cross-org + step existence verified first.',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiParam({ name: 'stepId', description: 'Step ID within the assessment' })
  @ApiParam({ name: 'attachmentId', description: 'Attachment ID to delete' })
  @ApiResponse({ status: 204, description: 'Attachment deleted' })
  async deleteStepAttachment(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @Param('stepId') stepId: string,
    @Param('attachmentId') attachmentId: string,
    @OrganizationId() organizationId: string,
  ): Promise<void> {
    await this.aiSystemsService.deleteStepAttachment(
      aiSystemId,
      assessmentId,
      stepId,
      organizationId,
      attachmentId,
    );
  }

  @Post(':id/assessments/:assessmentId/generate-technical-doc')
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Generate Art. 11 Technical Documentation PDF' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiResponse({ status: 201, description: 'Technical documentation generated' })
  async generateTechnicalDoc(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.generateTechnicalDoc(
      aiSystemId,
      assessmentId,
      organizationId,
    );
  }

  @Post(':id/assessments/:assessmentId/generate-declaration')
  @RequirePermission('finding', 'create')
  @ApiOperation({ summary: 'Generate Art. 47 EU Declaration of Conformity PDF' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiBody({ type: GenerateDeclarationDto })
  @ApiResponse({ status: 201, description: 'Declaration of conformity generated' })
  async generateDeclaration(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @Body() dto: GenerateDeclarationDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.aiSystemsService.generateDeclaration(
      aiSystemId,
      assessmentId,
      organizationId,
      dto,
      authContext.memberId,
    );
  }

  @Post(':id/assessments/:assessmentId/upload-signed-declaration')
  @RequirePermission('finding', 'create')
  @ApiOperation({
    summary: 'Upload an externally-signed (e.g. eIDAS QES) EU Declaration of Conformity PDF',
  })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiBody({ type: UploadSignedDeclarationDto })
  @ApiResponse({ status: 201, description: 'Signed declaration stored + attested' })
  async uploadSignedDeclaration(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @Body() dto: UploadSignedDeclarationDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.aiSystemsService.uploadSignedDeclaration(
      aiSystemId,
      assessmentId,
      organizationId,
      authContext.memberId,
      dto,
    );
  }

  @Patch(':id/assessments/:assessmentId/ce-marking')
  @RequirePermission('finding', 'update')
  @ApiOperation({ summary: 'Apply CE marking to AI system (Art. 48)' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiResponse({ status: 200, description: 'CE marking applied' })
  @ApiResponse({ status: 400, description: 'Prerequisites not met' })
  async updateCeMarking(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.updateCeMarking(
      aiSystemId,
      assessmentId,
      organizationId,
    );
  }

  @Get(':id/assessments/:assessmentId/documents')
  @RequirePermission('finding', 'read')
  @ApiOperation({ summary: 'List generated documents for a conformity assessment' })
  @ApiParam({ name: 'id', description: 'AI System ID' })
  @ApiParam({ name: 'assessmentId', description: 'Conformity Assessment ID' })
  @ApiResponse({ status: 200, description: 'List of documents' })
  async getAssessmentDocuments(
    @Param('id') aiSystemId: string,
    @Param('assessmentId') assessmentId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.aiSystemsService.getAssessmentDocuments(
      aiSystemId,
      assessmentId,
      organizationId,
    );
  }
}
