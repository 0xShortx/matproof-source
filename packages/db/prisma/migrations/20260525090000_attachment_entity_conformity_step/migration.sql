-- Per-step evidence attachments on AI conformity assessments. The
-- attachment's entityId is a composite "{assessmentId}:{stepId}" since
-- steps live as JSON inside AiConformityAssessment.steps and have no row
-- id of their own. AiSystemsService.verifyStep enforces cross-org +
-- step-existence before delegating to AttachmentsService.

ALTER TYPE "AttachmentEntityType" ADD VALUE 'conformity_step';
